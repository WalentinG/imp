// Чего отряду не хватает на его работу и кто это даст (Г11, Г20, Р1): отряд стоит без дела — игрок видит почему и что сделать. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, type Good, type RecipeId } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { POLITICS, ownerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { planOf } from './economyOrders.ts';
import { leftOf } from './economyLimits.ts';
import { workerFor, type Worker } from './supply.ts';
import { checkDeal, dealOf } from './tradeOrders.ts';
import { specOf, targets, workAt } from './unitOrders.ts';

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
function sourceOf(seen: Game, draft: Draft, me: PowerId, good: Good): Pick<Lack, 'source' | 'coming'> {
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
