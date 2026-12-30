// Чего отряду не хватает на его работу и кто это даст (Г11, Г20, Р1): отряд стоит без дела — игрок видит почему и что сделать. DOM нет.
import type { Game, Order, PowerId } from '@imp/rules';
import { FORT_WORK, RAIL_WORK, TOWN_WORK, RECIPES, RECIPE_IDS, levelWork, portWork, roadWorkIn, type Bundle, type Good, type RecipeId } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, ownerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, fortCap, recipeOpen, townsOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { planOf } from './economyOrders.ts';
import { leftOf } from './economyLimits.ts';
import { workerFor, type Worker } from './supply.ts';
import { checkDeal, dealOf } from './tradeOrders.ts';
import { choices, overseas, specOf, targets, workAt } from './unitOrders.ts';

/** Откуда товар: сделать в «Хозяйстве», купить на «Рынке» или сырьё для него даст отряд на карте. */
export type Source = 'make' | 'buy' | Worker;

export interface Lack {
  readonly good: Good;
  /** Сколько нужно на одну работу. */
  readonly need: number;
  readonly source: Source | null;
  /** Черновик уже делает или покупает товар: будет к следующему ходу. */
  readonly coming: boolean;
}

/** Отказ движка, который здесь объясняется. */
export const SHORT = 'не хватает материалов';

const recipeFor = (seen: Game, me: PowerId, good: Good): RecipeId | undefined =>
  RECIPE_IDS.find((id) => RECIPES[id].output === good && recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id));

/** Кто даст товар; `coming` — черновик уже его даёт. */
export function sourceOf(seen: Game, draft: Draft, me: PowerId, good: Good): Pick<Lack, 'source' | 'coming'> {
  const recipe = recipeFor(seen, me, good);
  if (recipe && (planOf(seen, draft, me)[recipe] ?? 0) > 0) return { source: 'make', coming: true };
  if (dealOf(seen, draft, me, good) > 0) return { source: 'buy', coming: true };
  const input = recipe ? (Object.entries(RECIPES[recipe].input) as [Good, number][]) : [];
  if (recipe && input.every(([raw, n]) => leftOf(seen, draft, me, raw) >= n)) return { source: 'make', coming: false };
  if (checkDeal(seen, draft, me, good, 1).ok) return { source: 'buy', coming: false };
  return { source: workerOf(seen, draft, me, good), coming: false };
}

/** Кто на карте даст сырьё для товара, которого не сделать из склада: строитель, инженер или исследователь. */
function workerOf(seen: Game, draft: Draft, me: PowerId, good: Good): Worker | null {
  const recipe = recipeFor(seen, me, good);
  const raw = recipe && (Object.entries(RECIPES[recipe].input) as [Good, number][]).find(([g, n]) => leftOf(seen, draft, me, g) < n)?.[0];
  return raw ? workerFor(seen, me, raw) : null;
}

/** У отряда рынка нет: купить можно — кнопкой тот, кто даст сырьё, а рынок словами (`market`). */
export function ownWay(seen: Game, draft: Draft, me: PowerId, good: Good): Pick<Stuff, 'source' | 'coming' | 'market'> {
  const from = sourceOf(seen, draft, me, good);
  if (from.source !== 'buy' || from.coming) return from;
  return { source: workerOf(seen, draft, me, good) ?? 'buy', coming: false, market: true };
}

/** Чего не хватит приказу отряда после прочих приказов хода и кто это даст. Пусто — хватает (Г11, Г20). */
export function needOf(seen: Game, draft: Draft, order: Order): Lack[] {
  const me = order.power as PowerId;
  const left = draft.filter((o) => o.unit !== order.unit);
  const cost = Object.entries(specOf(seen, order)?.cost ?? {}) as [Good, number][];
  return cost.filter(([good, n]) => good !== 'money' && leftOf(seen, left, me, good) < n).map(([good, need]) => ({ good, need, ...sourceOf(seen, left, me, good) }));
}

/**
 * Отряд свободен, но работы касанием у него нет ни одной, потому что на неё нет материалов: чего не хватает на самую дешёвую
 * и откуда это взять. Есть хоть одна работа или дело не в материалах — пусто.
 */
export function lacks(seen: Game, draft: Draft, unit: Unit): Lack[] {
  if (targets(seen, unit).length) return [];
  const { cells } = seen.board;
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const near = ['engineer', 'railBuilder'].includes(unit.kind) ? cells[unit.cell]!.neighbors.map((id) => cells[id]!) : cells.filter((c) => ownerOf(seen.board, politics, c.id) === unit.power);
  const shelf = (seen.state.modules[STOCK] as StockState)[unit.power]!;
  let best: [Good, number][] | null = null;
  for (const c of near) {
    if (!c.terrain || c.terrain.water) continue;
    const work = workAt(seen, unit, c.x, c.y);
    if (work.verdict.ok || work.verdict.reason !== SHORT) continue;
    const missing = Object.entries(specOf(seen, work.order)?.cost ?? {}).filter(([g, n]) => g !== 'money' && shelf[g as Good] < n!) as [Good, number][];
    if (!best || missing.length < best.length) best = missing;
  }
  return (best ?? []).map(([good, need]) => ({ good, need, ...sourceOf(seen, draft, unit.power, good) }));
}

/** Отряду есть работа, но ни на одну не хватает материалов после прочих приказов хода: приказа он не ждёт. Нет работы рядом вовсе — ждёт: его надо перевести. */
export function stalled(seen: Game, draft: Draft, unit: Unit): boolean {
  const open = [...targets(seen, unit), ...choices(seen, unit).filter((c) => c.verdict.ok).map((c) => c.order)];
  const paid = (order: Order): boolean => (Object.entries(specOf(seen, order)?.cost ?? {}) as [Good, number][]).every(([good, n]) => leftOf(seen, draft, unit.power, good) >= n);
  return open.length ? !open.some(paid) : lacks(seen, draft, unit).length > 0;
}

/** Работа отряда и её цена: значок карты, подпись (уровень клетки) и товары. */
export interface Price {
  readonly sign: string;
  readonly label: string;
  readonly cost: Bundle;
  /** Срок в ходах; у дороги — по лёгкой местности (Г20). */
  readonly turns: number;
  /** Ещё не открыто наукой: столбец бесцветный, но цена видна. */
  readonly off?: boolean;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

/** Г11–Г26: все работы отряда с ценами — дорога, порт, форт I–III; уровни клетки и город; рельсы. Не открытое наукой — `off`. */
export function pricesOf(seen: Game, unit: Unit): Price[] {
  const tech = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const afar = overseas(seen, seen.board.cells[unit.cell]!);
  switch (unit.kind) {
    case 'engineer': return [
      { sign: 'road', label: '', ...roadWorkIn('.', '.', afar) },
      { sign: 'port', label: '', ...portWork(afar) },
      ...[1, 2, 3].map((n) => ({ sign: 'fort', label: ROMAN[n]!, ...FORT_WORK[n]!, off: n > fortCap(tech, unit.power) })),
    ];
    case 'builder': return [...[1, 2, 3, 4].map((n) => ({ sign: 'improve', label: ROMAN[n]!, ...levelWork(n, afar)! })), { sign: 'town', label: '', ...TOWN_WORK, off: !townsOpen(tech, unit.power) }];
    case 'railBuilder': return [{ sign: 'rail', label: '', ...RAIL_WORK }];
    default: return [];
  }
}

/** Товар работ отряда: сколько есть после приказов хода; не хватает даже на самую дешёвую из них — кто даст. */
export interface Stuff {
  readonly good: Good;
  readonly have: number;
  readonly source: Source | null;
  readonly coming: boolean;
  /** Товар есть, но кончится: хватит на столько ходов работы, а своего не прибудет. */
  readonly turns?: number;
  /** Его можно купить на «Рынке» — сказать словами. */
  readonly market?: boolean;
}

/** За сколько ходов до конца товара предупреждать: успеть поставить производство, строителя или исследователя. */
export const SOON = 3;

/** Сколько товара уходит за ход: приказы хода или, если их меньше, по самой дешёвой работе каждого своего отряда. */
function burnOf(seen: Game, draft: Draft, me: PowerId, good: Good): number {
  const crew = (seen.state.modules[CIVILIANS] as CiviliansState).units.filter((u) => u.power === me)
    .map((u) => Math.min(...pricesOf(seen, u).filter(({ off }) => !off).map(({ cost }) => cost[good] ?? Infinity)))
    .filter((n) => n < Infinity);
  const spent = (seen.state.modules[STOCK] as StockState)[me]![good] - leftOf(seen, draft, me, good);
  return Math.max(spent, crew.reduce((a, n) => a + n, 0));
}

export function stuffOf(seen: Game, draft: Draft, me: PowerId, prices: readonly Price[]): Stuff[] {
  const goods = [...new Set(prices.flatMap(({ cost }) => Object.keys(cost)))].filter((g) => g !== 'money') as Good[];
  return goods.map((good) => {
    const have = leftOf(seen, draft, me, good);
    // Кто даст товар — только для открытых работ: под закрытую наукой зазывать на рынок незачем.
    const least = Math.min(...prices.filter(({ off }) => !off).map(({ cost }) => cost[good] ?? Infinity));
    if (least === Infinity) return { good, have, source: null, coming: false };
    if (have < least) return { good, have, ...ownWay(seen, draft, me, good) };
    // Хватает, но ненадолго: кто даст — заранее, пока отряды не встали (Г11, Г20, Г21).
    const burn = burnOf(seen, draft, me, good);
    const turns = burn > 0 ? Math.floor(have / burn) : Infinity;
    const from = turns <= SOON ? ownWay(seen, draft, me, good) : null;
    return from && !from.coming ? { good, have, ...from, turns } : { good, have, source: null, coming: false };
  });
}
