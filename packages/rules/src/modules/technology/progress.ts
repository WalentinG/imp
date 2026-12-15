// Числа одного проекта за ход: места, вклад, шанс (У2, У8, У9, У12, У13).

import type { DeepReadonly } from '../../core/index.ts';
import { FOREIGN_KNOWLEDGE, PROJECTS, TECHS, type TechId } from '../../content/index.ts';

/** У2, У13: сколько проектов держава ведёт одновременно. */
export const placesOf = (known: DeepReadonly<TechId[]>): number => PROJECTS + known.reduce((sum, id) => sum + TECHS[id].slots, 0);

/** Вклад хода: деньги с прибавкой У12, вниз, и чужие знания У9; `others` — сколько держав науку уже знают. */
export function gainOf(id: TechId, paid: number, known: DeepReadonly<TechId[]>, others: number): number {
  const percent = known.reduce((sum, own) => sum + TECHS[own].boost, 100);
  return Math.floor((paid * percent) / 100) + (others * TECHS[id].price * FOREIGN_KNOWLEDGE) / 100;
}

/** У8: шанс открытия — вклад к этому числу; накопленное всегда меньше двух цен. */
export const restOf = (id: TechId, saved: number): number => 2 * TECHS[id].price - saved;
