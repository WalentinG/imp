// Тестовые модули: проверяют механизм ядра, в игру не входят.
import { readFileSync } from 'node:fs';
import { Rng, no, OK } from '../src/core/index.ts';
import { defineModule } from '../src/engine/index.ts';
import { answer, resolveTurn, type Game, type Grid, type TurnResult } from '../src/index.ts';

export const loadExample = (name: string): Grid =>
  JSON.parse(readFileSync(new URL(`../../../docs/examples/${name}.json`, import.meta.url), 'utf8')) as Grid;

/** Копит броски своего потока в нескольких фазах; принимает приказ `ping`. */
export const dice = defineModule<{ rolls: number[]; pings: number }>({
  id: 'dice',
  init: ({ rng }) => ({ rolls: [rng.int(1000)], pings: 0 }),
  orders: {
    ping: (order) => (typeof order.n === 'number' ? OK : no('нужно число n')),
  },
  phases: {
    production: ({ self, rng, orders }) => ({
      state: { rolls: [...self.rolls, rng.int(1000)].slice(-20), pings: self.pings + orders.length },
      events: orders.map((o) => ({ type: 'dice/pinged', data: o.n })),
    }),
    research: ({ self, rng }) => ({ state: { ...self, rolls: [...self.rolls, rng.int(6)].slice(-20) } }),
  },
});

/** Раз в 10 ходов спрашивает державу в торговой фазе и запоминает ответ. */
export const market = defineModule<{ deals: string[]; noise: number }>({
  id: 'market',
  init: () => ({ deals: [], noise: 0 }),
  phases: {
    trade: ({ self, turn, rng, answers, settings }) => {
      const offer = rng.int(100);
      if (turn % 10 === 0 && !answers)
        return { questions: settings.powers.map((power) => ({ id: `${turn}:${power}`, power, module: 'market', kind: 'buy', data: offer })) };
      const taken = (answers ?? []).filter((a) => a.value === true).map((a) => `${turn}:${a.id}:${offer}`);
      return { state: { deals: [...self.deals, ...taken], noise: self.noise + offer } };
    },
  },
});

/** Отвечает «да» на всё — так играют боты и тесты. */
export function playTurn(game: Game, orders: Parameters<typeof resolveTurn>[1] = []): TurnResult {
  let result = resolveTurn(game, orders);
  while (result.status === 'awaiting') result = answer(result.game, result.questions.map((q) => ({ id: q.id, value: true })));
  return result;
}

export function play(game: Game, turns: number): Game {
  for (let i = 0; i < turns; i++) game = playTurn(game, [{ power: 'portugal', order: 'ping', n: i }]).game;
  return game;
}

// ── Партии с модулями правил ────────────────────────────────────────────────
import { cellAt } from '../src/board/index.ts';
import type { Bundle, ShipKind } from '../src/content/index.ts';
import { createGame, type Order } from '../src/index.ts';
import type { ArmyState, Regiment } from '../src/modules/army/api.ts';
import type { CiviliansState } from '../src/modules/civilians/api.ts';
import type { NavyState } from '../src/modules/navy/api.ts';
import type { Credit, CreditState } from '../src/modules/credit/api.ts';
import type { Crew, IndustryState } from '../src/modules/industry/api.ts';
import type { PoliticsState } from '../src/modules/politics/api.ts';
import type { Shelf, StockState } from '../src/modules/stock/api.ts';
import type { Science, TechnologyState } from '../src/modules/technology/api.ts';
import type { Lots, TradeState } from '../src/modules/trade/api.ts';

export const PORTUGAL = loadExample('portugal');
/** Две державы на карте Португалии: Испании отдана область 3 со столицей в Алексе. */
export const TWO = { politics: { powers: { portugal: { provinces: [1, 2, 4, 5] }, spain: { provinces: [3], capital: [9, 4] } } } };

export const solo = (modules: Record<string, unknown> = {}, seed = 1): Game => createGame(PORTUGAL, { powers: ['portugal'], modules }, seed);
export const duo = (modules: Record<string, unknown> = {}, seed = 1): Game =>
  createGame(PORTUGAL, { powers: ['portugal', 'spain'], modules: { ...TWO, ...modules } }, seed);

export const at = (game: Game, x: number, y: number): number => cellAt(game.board, x, y)!.id;
export const civ = (game: Game): CiviliansState => game.state.modules.civilians as CiviliansState;
/** Клетки по координатам: cells(game, [4, 4], [4, 3]). */
export const cells = (game: Game, ...xy: [number, number][]): number[] => xy.map(([x, y]) => at(game, x, y));
/** Состояние civilians с подменой: уровни, дороги, рельсы и порты ставятся сразу, без ходов стройки. */
export function built(game: Game, land: { levels?: [number, number, number][]; roads?: [number, number, number, number][]; rails?: [number, number, number, number][]; ports?: [number, number][] }): Game {
  const state = structuredClone(civ(game));
  for (const [x, y, level] of land.levels ?? []) state.levels[at(game, x, y)] = level;
  for (const list of ['roads', 'rails'] as const)
    for (const [x, y, u, v] of land[list] ?? []) state[list].push([at(game, x, y), at(game, u, v)].sort((a, b) => a - b) as [number, number]);
  for (const [x, y] of land.ports ?? []) state.ports.push(at(game, x, y));
  return patch(game, 'civilians', state);
}
export const pol = (game: Game): PoliticsState => game.state.modules.politics as PoliticsState;
export const shelf = (game: Game, power = 'portugal') => (game.state.modules.stock as StockState)[power]!;
export const arm = (game: Game): Regiment[] => (game.state.modules.army as ArmyState).regiments;
export const nav = (game: Game): NavyState => game.state.modules.navy as NavyState;
/** Корабли, трюмы которых в сумме дают столько единиц: fleet(8) — ост-индский корабль. Это настройка партии: `solo(fleet(8))`. */
const FLEETS: Readonly<Record<number, ShipKind[]>> = { 0: [], 3: ['carrack'], 4: ['fluyte'], 8: ['indiaman'], 9: ['carrack', 'carrack', 'carrack'], 40: ['steamship', 'steamship', 'steamship', 'steamship'] };
export const fleet = (holds: number): { navy: { start: ShipKind[] } } => ({ navy: { start: FLEETS[holds]! } });
export const ind = (game: Game): IndustryState => game.state.modules.industry as IndustryState;
/** Рабочие Португалии с подменой: staff(game, { peasant: 2, master: [3, 1] }) — всего и больных; остальных уровней нет. */
export function staff(game: Game, crews: Partial<Record<keyof IndustryState['workers'][string], number | [number, number]>>): Game {
  const crew = (n: number | [number, number] = 0): Crew => (typeof n === 'number' ? { total: n, sick: 0 } : { total: n[0], sick: n[1] });
  const workers = { peasant: crew(crews.peasant), apprentice: crew(crews.apprentice), journeyman: crew(crews.journeyman), master: crew(crews.master) };
  return patch(game, 'industry', { ...ind(game), workers: { ...ind(game).workers, portugal: workers } });
}
export const trd = (game: Game): TradeState => game.state.modules.trade as TradeState;
/** Приказ торговли: deal('spain', { coal: 3 }, { cloth: 2 }) — заявки, предложения. */
export const deal = (power: string, bids: Lots = {}, offers: Lots = {}): Order => ({ power, order: 'trade', bids, offers });
/** Три державы: у Испании область 3, у Франции — 2. */
export const trio = (modules: Record<string, unknown> = {}): Game =>
  createGame(PORTUGAL, { powers: ['portugal', 'spain', 'france'], modules: { politics: { powers: { portugal: { provinces: [1, 4, 5] }, spain: { provinces: [3], capital: [9, 4] }, france: { provinces: [2], capital: [5, 1] } } }, ...modules } }, 1);
/** Подмена строк склада: stocked(game, { spain: { coal: 5, money: -200, limit: 300 } }). */
export const stocked = (game: Game, goods: Record<string, Partial<Shelf>>): Game =>
  patch(game, 'stock', { ...(game.state.modules.stock as StockState), ...Object.fromEntries(Object.entries(goods).map(([p, set]) => [p, { ...shelf(game, p), ...set }])) });
/** Та же партия, но с другим номером хода: от него зависит очередь держав (Б3). */
export const onTurn = (game: Game, n: number): Game => ({ ...game, state: { ...game.state, turn: n } });
export const cred = (game: Game, power = 'portugal'): Credit => (game.state.modules.credit as CreditState)[power]!;
/** Кредит Португалии с подменой: owing(game, { rate: 12 }). */
export const owing = (game: Game, part: Partial<Credit>): Game =>
  patch(game, 'credit', { ...(game.state.modules.credit as CreditState), portugal: { ...cred(game), ...part } });
export const tec = (game: Game): TechnologyState => game.state.modules.technology as TechnologyState;
export const sci = (game: Game, power = 'portugal'): Science => tec(game)[power]!;
/** Наука державы с подменой: studying(game, { known: ['sawMill'], saved: { seedDrill: 100 } }). */
export const studying = (game: Game, part: Partial<Science>, power = 'portugal'): Game =>
  patch(game, 'technology', { ...tec(game), [power]: { ...sci(game, power), ...part } });
/** Приказ науки: research({ sawMill: 20 }). */
export const research = (plan: object, power = 'portugal'): Order => ({ power, order: 'research', plan });
/** Та же партия с другими бросками науки: сценарию нужно открытие к своему ходу, а срок науки случаен. */
export const rolling = (game: Game, technology: number): Game => ({ ...game, state: { ...game.state, rng: { ...game.state.rng, technology } } });
/** Та же партия с другими бросками флота (Щ25, Щ31). */
export const chance = (game: Game, navy: number): Game => ({ ...game, state: { ...game.state, rng: { ...game.state.rng, navy } } });
/** Та же партия, но ближайшие четыре броска науки больше 0,7: проект с меньшим шансом не откроется. */
export function unlucky(game: Game): Game {
  let state = 0;
  for (let rng = new Rng(state); ![0, 0, 0, 0].every(() => rng.float() > 0.7); rng = new Rng(state)) state++;
  return rolling(game, state);
}
export const unit = (game: Game, id: string) => civ(game).units.find((u) => u.id === id);

export const BUILDER = 'portugal-builder-1';
export const ENGINEER = 'portugal-engineer-1';
export const EXPLORER = 'portugal-explorer-1';
export const RAILMAN = 'portugal-railBuilder-1';

/** Приказ Португалии: cmd('move', BUILDER, 5, 3), cmd('improve', BUILDER). */
export const cmd = (order: string, unitId: string, x?: number, y?: number): Order => ({ power: 'portugal', order, unit: unitId, ...(x === undefined ? {} : { x, y }) });

/** Ход с приказами; ни один не должен быть отклонён, если не сказано иначе. */
export function turn(game: Game, orders: Order[] = [], strict = true): Game {
  const result = resolveTurn(game, orders);
  const bad = result.events.filter((e) => e.type === 'engine/orderRejected' || e.type === 'civilians/orderDropped');
  if (strict && bad.length) throw new Error(`отклонено: ${JSON.stringify(bad.map((e) => e.data))}`);
  return result.game;
}

/** Подменяет часть состояния модуля: так тесты изображают то, чего правила ещё не умеют (захват области). */
export function patch(game: Game, module: string, part: unknown): Game {
  return { ...game, state: { ...game.state, modules: { ...game.state.modules, [module]: part } } };
}
