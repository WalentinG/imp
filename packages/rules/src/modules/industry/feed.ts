// Еда и роскошь рабочих одной державы за ход (Е1–Е10): что есть → кто поел и что съедено.

import { FOODS, LUXURIES, WORKERS, WORKER_LEVELS, type Bundle, type Good, type WorkerLevel } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import type { Workers } from './api.ts';
import { sum, type Tally } from './bundle.ts';

/** Берёт до n единиц по одной, каждый раз ту, которой больше; при равенстве — первую в списке (Е2). */
function take(from: Tally, goods: readonly Good[], n: number, eaten: Tally): number {
  for (let got = 0; got < n; got++) {
    const good = goods.reduce((a, b) => ((from[b] ?? 0) > (from[a] ?? 0) ? b : a));
    if (!from[good]) return got;
    from[good]!--;
    eaten[good] = (eaten[good] ?? 0) + 1;
  }
  return n;
}

export function feed(before: DeepReadonly<Workers>, brought: Bundle, shelf: Bundle): { workers: Workers; eaten: Tally; died: number } {
  const workers = structuredClone(before) as Workers;
  const eaten: Tally = {};
  const top = [...WORKER_LEVELS].reverse(); // Е4, Е9: начиная с мастеров

  // Е3–Е5: сначала привезённое, потом запас; кому не досталось, умирает.
  const [fresh, stored] = [{ ...brought }, { ...shelf }];
  let died = 0;
  for (const level of top) {
    const { total } = workers[level];
    const first = take(fresh, FOODS, total, eaten);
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
