// Для окна «Еда»: откуда везут еду (по областям, П5, П6) и роскошь обученным (Е8–Е10). DOM нет.
// Области — из `landsOf` (выработка клеток и что не довезти); роскошь — склад и перевозка этого хода, как у движка в `delivery`.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, LUXURIES, RECIPES, RECIPE_IDS, WORKERS, WORKER_LEVELS, type Good, type WorkerLevel } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { reach } from './economyLimits.ts';
import { industry, planOf } from './economyOrders.ts';
import type { Food } from './foodBudget.ts';
import { arriving, haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { take, type Tally } from '@imp/rules/modules/industry';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { portsOf } from '@imp/rules/modules/transport';
import { landsOf } from './lands.ts';

export interface FoodLand {
  readonly name: string;
  /** Еда области: сколько дадут клетки и сколько из этого не довезти (нет пути или мал уровень). */
  readonly goods: readonly { readonly good: Food; readonly made: number; readonly stuck: number }[];
}

const isFood = (good: Good): good is Food => (FOODS as readonly Good[]).includes(good);

/** К7: рыба портов по областям — море и река рядом с портом дают по 1. */
function portFish(seen: Game, me: PowerId): Map<number, number> {
  const { board, state } = seen;
  const by = new Map<number, number>();
  for (const port of portsOf(board, state.modules[POLITICS] as PoliticsState, state.modules[CIVILIANS] as CiviliansState, me)) {
    const fish = [port, ...board.cells[port]!.neighbors].filter((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river).length;
    const { province } = board.cells[port]!;
    by.set(province, (by.get(province) ?? 0) + fish);
  }
  return by;
}

/** Свои области, что дают еду: клетки (П5, П6) и рыба портов (К7). Порядок — как в «Землях»: сперва столица. */
export function foodLands(seen: Game, me: PowerId): FoodLand[] {
  const fish = portFish(seen, me);
  return landsOf(seen, me).map((land) => {
    const goods = land.goods.flatMap((g) => (isFood(g.good) ? [{ good: g.good, made: g.made, stuck: g.stuck }] : []));
    const caught = fish.get(land.province) ?? 0;
    const was = goods.find((g) => g.good === 'fish');
    const all = !caught ? goods : was ? goods.map((g) => (g === was ? { ...g, made: g.made + caught } : g)) : [...goods, { good: 'fish' as Food, made: caught, stuck: 0 }];
    return { name: land.name, goods: all };
  }).filter((land) => land.goods.length > 0);
}

export interface Luxury {
  readonly level: WorkerLevel;
  readonly good: Good;
  /** Обученных этого уровня — каждому 1 роскошь за ход. */
  readonly need: number;
  /** Своей роскоши на складе и в перевозке этого хода: сделанная в этот же ход не годится (Е9). */
  readonly have: number;
  readonly stock: number;
  /** Сколько прибавит ход: привезут и сделают по плану — сделанное ложится на склад к следующему ходу. */
  readonly gain: number;
  /** Сколько её съедят в этот ход — и свои, и те, кому не хватило своей. */
  readonly eaten: number;
  /** Скольким этого уровня своей не хватило, но хватит другой. */
  readonly helped: number;
  /** Скольким этого уровня не хватит никакой (Е10). */
  readonly sick: number;
  /** Прибавит минус съедят; кому не досталось, тоже в счёт. */
  readonly net: number;
  /** Запас тает — на сколько ходов его хватит; `null` — не тает. */
  readonly lasts: number | null;
}

/** Е8–Е10: обученные и их роскошь, порядок как в `feed` движка: сперва каждому своя, потом любая, начиная с мастеров; `short` — скольким не хватит никакой (заболеют). */
export function luxuryOf(seen: Game, draft: Draft, me: PowerId): { readonly rows: readonly Luxury[]; readonly short: number } {
  const workers = industry(seen).workers[me]!;
  const shelf = shelfOf(seen, me);
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const pool: Tally = Object.fromEntries(LUXURIES.map((good) => [good, shelf[good] + arriving(haul, good)]));
  const have = { ...pool };
  const eaten: Tally = {};
  const crews = [...WORKER_LEVELS].reverse().flatMap((level) => {
    const good = WORKERS[level].luxury;
    return good ? [{ level, good, need: workers[level].total }] : [];
  }).map((crew) => ({ ...crew, lack: crew.need - take(pool, [crew.good], crew.need, eaten) }))
    .map((crew) => ({ ...crew, helped: take(pool, LUXURIES, crew.lack, eaten) }));
  const rows = crews.reverse().map(({ level, good, need, lack, helped }) => {
    const [stock, ate, sick, made] = [shelf[good], eaten[good] ?? 0, lack - helped, madeOf(seen, draft, me, good)];
    const gain = arriving(haul, good) + made;
    const net = gain - ate - sick;
    return { level, good, need, have: have[good] ?? 0, stock, gain, eaten: ate, helped, sick, net, lasts: net < 0 ? Math.max(0, Math.floor((stock - made) / -net)) : null };
  });
  return { rows, short: rows.reduce((n, r) => n + r.sick, 0) };
}

/** Сколько товара сделает план этого хода; план больше сырья или труда — сколько выйдет. */
const madeOf = (seen: Game, draft: Draft, me: PowerId, good: Good): number =>
  RECIPE_IDS.filter((id) => RECIPES[id].output === good).reduce((n, id) => n + Math.min(planOf(seen, draft, me)[id] ?? 0, reach(seen, draft, me, id).can), 0);
