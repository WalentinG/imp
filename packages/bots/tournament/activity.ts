// Замер того, что видит человек: игрок стоит на месте, остальные — боты с характерами «по стране», как в packages/app/src/party.ts.
// Казна по ходам, стройки, наём, рынок, войны, захваты и куда ушли деньги.
import { createGame, type GameEvent, type PowerId } from '@imp/rules';
import type { Claim } from '@imp/rules/modules/stock';
import type { Deal } from '@imp/rules/modules/trade';
import { makeWorld } from '@imp/worlds';
import { byCountry, type Bot } from '../src/index.ts';
import { play } from './play.ts';

/** Куда уходят деньги: по модулю, который их списал. */
export const SPENDS = ['trade', 'technology', 'diplomacy', 'industry', 'army', 'navy', 'civilians', 'other'] as const;
export type Spend = (typeof SPENDS)[number];

export interface Activity {
  readonly power: PowerId;
  /** Казна в начале каждого хода, с первого. */
  readonly money: readonly number[];
  readonly improved: number;
  readonly roads: number;
  readonly regiments: number;
  readonly ships: number;
  /** Сделок на рынке: куплено и продано, долларов. */
  readonly bought: number;
  readonly sold: number;
  readonly spent: Readonly<Record<Spend, number>>;
  /** Ход первой своей войны; null — не было. */
  readonly war: number | null;
  readonly captured: number;
}

export interface Activities {
  readonly world: number;
  readonly me: PowerId;
  readonly powers: readonly Activity[];
}

const moduleOf = (id: string): Spend => {
  const head = id.split(':')[0]!;
  return (SPENDS as readonly string[]).includes(head) ? (head as Spend) : 'other';
};

/** Партия мира `number`: держава `me` не ходит, остальные — бот `bot`. */
export function activity(number: number, me: PowerId, bot: Bot, turns = 30): Activities {
  const { grid, options, seed, report } = makeWorld(number);
  const game = createGame(grid, options, seed);
  const cast = byCountry(game.state.settings.powers);
  const powers = game.state.settings.powers.filter((p) => p !== me);
  const rows = new Map(powers.map((p) => [p, { power: p, money: [] as number[], improved: 0, roads: 0, regiments: 0, ships: 0, bought: 0, sold: 0, spent: Object.fromEntries(SPENDS.map((s) => [s, 0])) as Record<Spend, number>, war: null as number | null, captured: 0 }]));
  const watch = (events: readonly GameEvent[], before: typeof game): void => {
    const stock = before.state.modules.stock as Record<PowerId, { money: number }>;
    for (const row of rows.values()) row.money.push(stock[row.power]!.money);
    for (const { type, data } of events) {
      const { power } = data as { power?: PowerId };
      const row = power ? rows.get(power) : undefined;
      if (type === 'trade/deal') {
        const { buyer, seller, count, price } = data as Deal;
        if (rows.has(buyer)) rows.get(buyer)!.bought += count * price;
        if (rows.has(seller)) rows.get(seller)!.sold += count * price;
      }
      if (!row) continue;
      if (type === 'stock/spent') row.spent[moduleOf((data as Claim).id)] += (data as Claim).cost.money ?? 0;
      if (type === 'civilians/improved') row.improved++;
      if (type === 'civilians/roadBuilt') row.roads++;
      if (type === 'army/enlisted') row.regiments++;
      if (type === 'navy/built') row.ships++;
      if (type === 'politics/captured') row.captured++;
      if (type === 'diplomacy/war' && (data as { reason?: string }).reason === 'own') row.war ??= before.state.turn;
    }
  };
  play(game, (power) => (power === me ? () => [] : (g, p) => bot(g, p, cast[p])), turns, watch);
  return { world: report.world, me, powers: [...rows.values()] };
}

/** «В нуле» — казна ниже этого. */
export const BROKE = 200;
/** Сколько ходов подряд бот может стоять в нуле (Ъ51). */
export const BROKE_TURNS = 3;

/** Самая длинная полоса ходов с казной ниже `BROKE`. */
export const brokeRun = (money: readonly number[]): number => {
  let [run, most] = [0, 0];
  for (const m of money) most = Math.max(most, (run = m < BROKE ? run + 1 : 0));
  return most;
};

const at = (money: readonly number[], turn: number): string => (money[turn - 1] === undefined ? '—' : `$${money[turn - 1]}`);

export function activityReport(all: readonly Activities[]): string {
  const head = ['Мир', 'Держава', 'Ход 1', '5', '10', '15', '20', '25', '30', 'Мин.', `< $${BROKE} подряд`, 'Улучш.', 'Дорог', 'Полков', 'Кораблей', 'Рынок куп./прод.', 'Война', 'Захв.'];
  const lines = all.flatMap(({ world, powers }) =>
    powers.map((a) =>
      [world, a.power, ...[1, 5, 10, 15, 20, 25, 30].map((t) => at(a.money, t)), `$${Math.min(...a.money)}`, brokeRun(a.money), a.improved, a.roads, a.regiments, a.ships, `$${a.bought} / $${a.sold}`, a.war ?? '—', a.captured].join(' | '),
    ),
  );
  const sum = (f: (a: Activity) => number): number => all.flatMap((w) => w.powers).reduce((s, a) => s + f(a), 0);
  const spent = SPENDS.map((s) => [s, sum((a) => a.spent[s])] as const).filter(([, n]) => n);
  const total = spent.reduce((s, [, n]) => s + n, 0);
  const bots = all.reduce((s, w) => s + w.powers.length, 0);
  return [
    `| ${head.join(' | ')} |`,
    `|${' --- |'.repeat(head.length)}`,
    ...lines.map((l) => `| ${l} |`),
    '',
    `Траты денег, всего $${total}: ${spent.map(([s, n]) => `${s} ${Math.round((100 * n) / total)}%`).join(', ')}`,
    `На бота: улучшений ${(sum((a) => a.improved) / bots).toFixed(1)}, дорог ${(sum((a) => a.roads) / bots).toFixed(1)}, полков ${(sum((a) => a.regiments) / bots).toFixed(1)}, кораблей ${(sum((a) => a.ships) / bots).toFixed(1)}, захватов ${(sum((a) => a.captured) / bots).toFixed(2)}; в нуле дольше ${BROKE_TURNS} ходов — ${all.flatMap((w) => w.powers).filter((a) => brokeRun(a.money) > BROKE_TURNS).length} из ${bots}`,
  ].join('\n');
}
