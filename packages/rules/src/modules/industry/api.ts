// Что другие модули видят у industry: рабочие державы, план производства и что ей открыто.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { WORKERS, WORKER_LEVELS, type RecipeId, type WorkerLevel } from '../../content/index.ts';

export const INDUSTRY = 'industry';

/** Рабочие одного уровня. Поимённо их нет: правилам хватает двух чисел. */
export interface Crew {
  total: number;
  /** Сколько из них больны: в этот ход труда не дают (Е10). */
  sick: number;
}
export type Workers = Record<WorkerLevel, Crew>;
/** Рецепт → сколько выпускать за ход. */
export type Plan = Partial<Record<RecipeId, number>>;

export interface IndustryState {
  workers: Record<PowerId, Workers>;
  /** Р7: план держится, пока его не сменят. */
  plans: Record<PowerId, Plan>;
  /** Р6: открытые рецепты; до этапа науки — из настройки. */
  recipes: RecipeId[];
  /** Л10: верхний уровень рабочих, 1 — только крестьяне; до этапа науки — из настройки. */
  maxWorkerLevel: number;
}

/** Л1, Л8: труд за ход. `away` — сколько рабочих уровня учится; больные уходят учиться первыми (Л9). */
export function laborOf(workers: DeepReadonly<Workers>, away: Readonly<Partial<Record<WorkerLevel, number>>> = {}): number {
  return WORKER_LEVELS.reduce((sum, level) => {
    const { total, sick } = workers[level];
    return sum + WORKERS[level].labor * (total - Math.max(sick, away[level] ?? 0));
  }, 0);
}
