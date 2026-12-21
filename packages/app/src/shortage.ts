// Чего отряду не хватает на его работу и кто это даст (Г11, Г20, Р1): отряд стоит без дела — игрок видит почему и что сделать. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { FORT_WORK, LEVEL_WORK, PORT_WORK, RAIL_WORK, TOWN_WORK, RECIPES, RECIPE_IDS, roadWork, type Bundle, type Good, type RecipeId } from '@imp/rules/content';
import { CIVILIANS, fortOf, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, ownerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { planOf } from './economyOrders.ts';
import { leftOf } from './economyLimits.ts';
import { workerFor, type Worker } from './supply.ts';
import { checkDeal, dealOf } from './tradeOrders.ts';
import { portSpots } from './portSpots.ts';
import { choices, specOf, targets, workAt } from './unitOrders.ts';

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
const SHORT = 'не хватает материалов';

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
  const raw = input.find(([g, n]) => leftOf(seen, draft, me, g) < n)?.[0];
  return { source: raw ? workerFor(seen, me, raw) : null, coming: false };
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

/** Работа отряда и её цена: значок карты, подпись (уровень клетки) и товары. */
export interface Price {
  readonly sign: string;
  readonly label: string;
  readonly cost: Bundle;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV'];

/** Г11–Г26: цены работ отряда — дорога, порт и форт там, где они возможны или упираются в материалы; уровни клетки и город; рельсы. */
export function pricesOf(seen: Game, unit: Unit): Price[] {
  const here = seen.board.cells[unit.cell]!;
  const near = choices(seen, unit).filter(({ verdict }) => verdict.ok || verdict.reason === SHORT).map(({ order }) => order.order);
  const fort = FORT_WORK[fortOf(seen.state.modules[CIVILIANS] as CiviliansState, here.id) + 1];
  switch (unit.kind) {
    case 'engineer': return [
      { sign: 'road', label: '', cost: roadWork(here.code, here.code).cost },
      // Якоря на берегах обещают порт: цена его видна сразу, а не только когда инженер уже на берегу.
      ...(near.includes('port') || portSpots(seen, unit).length ? [{ sign: 'port', label: '', cost: PORT_WORK.cost }] : []),
      ...(near.includes('fort') && fort ? [{ sign: 'fort', label: '', cost: fort.cost }] : []),
    ];
    case 'builder': return [...[1, 2, 3, 4].map((n) => ({ sign: 'improve', label: ROMAN[n]!, cost: LEVEL_WORK[n]!.cost })), { sign: 'town', label: '', cost: TOWN_WORK.cost }];
    case 'railBuilder': return [{ sign: 'rail', label: '', cost: RAIL_WORK.cost }];
    default: return [];
  }
}

/** Товар работ отряда: сколько есть после приказов хода; не хватает даже на самую дешёвую из них — кто даст. */
export interface Stuff {
  readonly good: Good;
  readonly have: number;
  readonly source: Source | null;
  readonly coming: boolean;
}

export function stuffOf(seen: Game, draft: Draft, me: PowerId, prices: readonly Price[]): Stuff[] {
  const goods = [...new Set(prices.flatMap(({ cost }) => Object.keys(cost)))].filter((g) => g !== 'money') as Good[];
  return goods.map((good) => {
    const have = leftOf(seen, draft, me, good);
    const least = Math.min(...prices.map(({ cost }) => cost[good] ?? Infinity));
    return { good, have, ...(have < least ? sourceOf(seen, draft, me, good) : { source: null, coming: false }) };
  });
}
