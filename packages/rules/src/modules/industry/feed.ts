// Еда и роскошь рабочих одной державы за ход (Е1–Е10, Е13): что есть → кто поел и что съедено.

import { FOODS, LUXURIES, WORKERS, WORKER_LEVELS, type Bundle, type WorkerLevel } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { take, type Workers } from './api.ts';
import { sum, type Tally } from './bundle.ts';

/** `local` — скольких кормят сами области (Е13). */
export function feed(before: DeepReadonly<Workers>, brought: Bundle, shelf: Bundle, local = 0): { workers: Workers; eaten: Tally; died: number } {
  const workers = structuredClone(before) as Workers;
  const eaten: Tally = {};
  const top = [...WORKER_LEVELS].reverse(); // Е4, Е9: начиная с мастеров

  // Е3–Е5: сначала привезённое, потом запас; кому не досталось, умирает.
  const [fresh, stored] = [{ ...brought }, { ...shelf }];
  let [died, free] = [0, local];
  for (const level of top) {
    const { total } = workers[level];
    const own = Math.min(free, total);
    free -= own;
    const first = own + take(fresh, FOODS, total - own, eaten);
    const fed = first + take(stored, FOODS, total - first, eaten);
    died += total - fed;
    workers[level] = { total: fed, sick: 0 };
  }

  // Е8–Е10: сперва каждый уровень берёт свою роскошь, потом любую; кому не досталось, болен.
  const luxuries = sum([brought, shelf]);
  const lacking = {} as Record<WorkerLevel, number>;
  for (const level of top) {
    const { luxury } = WORKERS[level];
    lacking[level] = luxury ? workers[level].total - take(luxuries, [luxury], workers[level].total, eaten) : 0;
  }
  for (const level of top) workers[level].sick = lacking[level] - take(luxuries, LUXURIES, lacking[level], eaten);

  return { workers, eaten, died };
}
