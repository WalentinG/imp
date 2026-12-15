// Еда полков одной державы за ход (Ш7–Ш9): кто поел, что съедено, кто погиб от голода.

import { FOODS, HUNGER_LOSS, REST, type Bundle } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { take, type Tally } from '../industry/api.ts';
import type { Regiment } from './api.ts';

interface Meal {
  /** Живые полки с новыми потерями, в том же порядке. */
  readonly regiments: Regiment[];
  readonly eaten: Tally;
  readonly hungry: number;
  readonly died: string[];
}

/** Еды не на всех: раньше едят те, кто раньше появился. `fought` — кто в этот ход был в бою: сытый, но не отдохнул (Ш9). */
export function feed(regiments: readonly DeepReadonly<Regiment>[], shelf: Bundle, fought: ReadonlySet<string>): Meal {
  const eaten: Tally = {};
  const fed = take({ ...shelf }, FOODS, regiments.length, eaten);
  const after = regiments.map((r, i) => ({ ...r, losses: i >= fed ? r.losses + HUNGER_LOSS : fought.has(r.id) ? r.losses : Math.max(0, r.losses - REST) }));
  return {
    regiments: after.filter((r) => r.losses < 100),
    eaten,
    hungry: regiments.length - fed,
    died: after.filter((r) => r.losses >= 100).map((r) => r.id),
  };
}
