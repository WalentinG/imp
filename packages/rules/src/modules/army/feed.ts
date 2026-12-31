// Еда полков одной державы за ход (Ш7–Ш9): кто поел, что съедено, кто погиб от голода.

import { HUNGER_LOSS, REST, type Bundle } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import type { Tally } from '../industry/api.ts';
import { served, type Regiment } from './api.ts';

interface Meal {
  /** Живые полки с новыми потерями, в том же порядке. */
  readonly regiments: Regiment[];
  readonly eaten: Tally;
  readonly hungry: number;
  readonly died: string[];
}

/** Еды не на всех: раньше едят те, кто раньше появился, последними — `last` (Ш16) и `fresh`: появившийся в этот ход без еды не слабеет (Ш7). `fought` — кто в этот ход был в бою: сытый, но не отдохнул (Ш9). */
export function feed(regiments: readonly DeepReadonly<Regiment>[], shelf: Bundle, fought: ReadonlySet<string>, last: ReadonlySet<string> = new Set(), fresh: ReadonlySet<string> = new Set()): Meal {
  const eaten: Tally = {};
  const fed = served(regiments, shelf, eaten, new Set([...last, ...fresh]));
  const starves = (r: { id: string }): boolean => !fed.has(r.id) && !fresh.has(r.id);
  const after = regiments.map((r) => ({ ...r, losses: starves(r) ? r.losses + HUNGER_LOSS : fought.has(r.id) ? r.losses : Math.max(0, r.losses - REST) }));
  return {
    regiments: after.filter((r) => r.losses < 100),
    eaten,
    hungry: regiments.filter(starves).length,
    died: after.filter((r) => r.losses >= 100).map((r) => r.id),
  };
}
