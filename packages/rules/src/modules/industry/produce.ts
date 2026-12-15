// Р7, Х2: сколько держава выпустит по своему плану в этот ход.

import { RECIPES, RECIPE_IDS, type Good, type RecipeId } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import type { Plan } from './api.ts';

export interface Run {
  readonly recipe: RecipeId;
  /** Сколько в плане и сколько из этого выйдет. */
  readonly planned: number;
  readonly count: number;
}

/** Рецепты идут в порядке таблицы; каждый урезается до оставшегося сырья и труда. */
export function runs(plan: DeepReadonly<Plan>, shelf: DeepReadonly<Record<Good, number>>, labor: number): Run[] {
  const left: Record<Good, number> = { ...shelf };
  const out: Run[] = [];
  for (const recipe of RECIPE_IDS) {
    const planned = plan[recipe] ?? 0;
    if (planned === 0) continue;
    const { input, labor: each } = RECIPES[recipe];
    const inputs = Object.entries(input) as [Good, number][];
    const count = Math.min(planned, Math.floor(labor / each), ...inputs.map(([good, n]) => Math.floor(left[good] / n)));
    for (const [good, n] of inputs) left[good] -= n * count;
    labor -= each * count;
    out.push({ recipe, planned, count });
  }
  return out;
}
