// Что другие модули видят у industry: рабочие державы и план производства; просьба отдать крестьянина.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { WORKERS, WORKER_LEVELS, type Good, type RecipeId, type WorkerLevel } from '../../content/index.ts';
import type { Tally } from './bundle.ts';

export type { Tally };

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
}

/** Л1, Л8: труд за ход. `away` — сколько рабочих уровня учится; больные уходят учиться первыми (Л9). */
export function laborOf(workers: DeepReadonly<Workers>, away: Readonly<Partial<Record<WorkerLevel, number>>> = {}): number {
  return WORKER_LEVELS.reduce((sum, level) => {
    const { total, sick } = workers[level];
    return sum + WORKERS[level].labor * (total - Math.max(sick, away[level] ?? 0));
  }, 0);
}

/**
 * Ш3, Ш4: просьба отдать крестьянина за то, что оплачивает запрос `claim` к складу. Объявляется в фазе 0 раньше industry.
 * Крестьянин не работает весь ход, а уходит, только если склад запрос оплатил. Просить не больше, чем есть крестьян.
 */
export const draft = (claim: string, power: PowerId): GameEvent => ({ type: 'industry/draft', data: { claim, power } });

/** Берёт до n единиц по одной, каждый раз ту, которой больше; при равенстве — первую в списке (Е2). Так едят рабочие и полки (Ш7). */
export function take(from: Tally, goods: readonly Good[], n: number, eaten: Tally): number {
  for (let got = 0; got < n; got++) {
    const good = goods.reduce((a, b) => ((from[b] ?? 0) > (from[a] ?? 0) ? b : a));
    if (!from[good]) return got;
    from[good]!--;
    eaten[good] = (eaten[good] ?? 0) + 1;
  }
  return n;
}
