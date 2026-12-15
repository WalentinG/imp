// Проверка приказов produce, recruit, train: каждый отдельно, по состоянию на начало хода (раздел 8 свода).

import { OK, no, type Order, type Verdict } from '../../core/index.ts';
import { RECIPES, WORKERS, WORKER_LEVELS, isRecipe, type Bundle, type Good, type WorkerLevel } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { STOCK, available, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, recipeOpen, trainingOpen, type TechnologyState } from '../technology/api.ts';
import { INDUSTRY, laborOf, type IndustryState } from './api.ts';
import { sum, times } from './bundle.ts';

const whole = (n: unknown, least: number): n is number => Number.isSafeInteger(n) && (n as number) >= least;
const isTable = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Уровни, на которые учат; крестьян не учат, а нанимают. */
export const TRAINED = WORKER_LEVELS.slice(1);
/** С какого уровня учат на этот (Л6). */
export const below = (level: WorkerLevel): WorkerLevel => WORKER_LEVELS[WORKER_LEVELS.indexOf(level) - 1]!;

/** Первый товар, которого не хватает на складе державы. */
function lacks(ctx: ReadCtx, order: Order, cost: Bundle): Good | undefined {
  const shelf = ctx.read<StockState>(STOCK)[order.power]!;
  return (Object.keys(cost) as Good[]).find((good) => available(shelf, good) < (cost[good] ?? 0));
}

/** { order: 'produce', plan: { paper: 2 } } — рецепт → сколько выпускать каждый ход; {} — ничего. */
export function checkProduce(order: Order, ctx: ReadCtx): Verdict {
  const state = ctx.read<IndustryState>(INDUSTRY);
  if (!isTable(order.plan)) return no('нужен plan: рецепт → сколько выпускать');
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  const inputs: Bundle[] = [];
  let labor = 0;
  for (const [id, n] of Object.entries(order.plan)) {
    if (!isRecipe(id)) return no(`нет рецепта ${id}`);
    if (!recipeOpen(science, order.power, id)) return no(`рецепт ${id} закрыт, нужна наука`);
    if (!whole(n, 0)) return no(`число для ${id} не целое или меньше нуля`);
    inputs.push(times(RECIPES[id].input, n));
    labor += RECIPES[id].labor * n;
  }
  if (lacks(ctx, order, sum(inputs))) return no('не хватает сырья');
  return labor > laborOf(state.workers[order.power]!) ? no('не хватает труда') : OK;
}

/** { order: 'recruit', count: 2 } — сколько крестьян нанять. */
export function checkRecruit(order: Order, ctx: ReadCtx): Verdict {
  if (!whole(order.count, 1)) return no('число не целое или меньше 1');
  return lacks(ctx, order, times(WORKERS.peasant.cost, order.count)) ? no('не хватает ткани') : OK;
}

/** { order: 'train', plan: { apprentice: 1 } } — в какой уровень → сколько. */
export function checkTrain(order: Order, ctx: ReadCtx): Verdict {
  const state = ctx.read<IndustryState>(INDUSTRY);
  if (!isTable(order.plan)) return no('нужен plan: уровень → сколько обучить');
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  const costs: Bundle[] = [];
  for (const [name, n] of Object.entries(order.plan)) {
    const level = TRAINED.find((l) => l === name);
    if (!level) return no(`нет уровня ${name}`);
    if (!trainingOpen(science, order.power, level)) return no(`уровень ${name} закрыт, нужна наука`);
    if (!whole(n, 0)) return no(`число для ${name} не целое или меньше нуля`);
    if (state.workers[order.power]![below(level)].total < n) return no('столько рабочих предыдущего уровня нет');
    costs.push(times(WORKERS[level].cost, n));
  }
  const missing = lacks(ctx, order, sum(costs));
  return missing ? no(missing === 'money' ? 'не хватает денег' : 'не хватает бумаги') : OK;
}
