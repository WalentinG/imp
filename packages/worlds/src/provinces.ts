// Ь4, Ь10, Ь12: страна делится на равные области, в каждой один город.
import { spread } from './centers.ts';
import { NEIGHBORS, Refusal, distances, type CellId, type Cells } from './field.ts';
import type { Country } from './countries.ts';
import type { Random } from './random.ts';
import { split } from './split.ts';

/** Меньше стольких клеток область не бывает. */
export const SMALLEST = 8;
const TRIES = 12;
/** Сколько раз центры областей переезжают в их середину. */
const ROUNDS = 4;

export interface Province {
  readonly cells: Cells;
  readonly town: CellId;
}

/** Середина области: клетка, от которой до остальных в сумме ближе всего. */
function middle(cells: Cells, allowed: readonly CellId[]): CellId | undefined {
  const sum = (id: CellId): number => [...distances(cells, id).values()].reduce((a, b) => a + b, 0);
  return allowed.map((id) => ({ id, sum: sum(id) })).sort((a, b) => a.sum - b.sum || a.id - b.id)[0]?.id;
}

/** Области страны; первая — со столицей. */
export function makeProvinces(random: Random, { name, capital, cells, provinces }: Country): Province[] {
  const areas = Array.from({ length: provinces }, () => cells.size / provinces);
  // Ь10: рядом со столицей городов нет.
  const free = [...cells].filter((id) => id !== capital && !NEIGHBORS[capital]!.includes(id));
  let best: Province[] = [];
  let bestSize = 0;
  for (let attempt = 0; attempt < TRIES && bestSize < Math.floor(areas[0]!) - 1; attempt++) {
    // Первая попытка — подальше друг от друга, дальше — от случайной клетки.
    const start = attempt ? [capital, free[Math.floor(random() * free.length)]!] : [capital];
    let centers = [...start, ...spread(random, cells, Array.from({ length: provinces - start.length }, () => free), start)];
    let parts = split(cells, centers, areas);
    for (let round = 0; round < ROUNDS; round++) {
      centers = parts.map((part, i) => (i ? middle(part, free.filter((id) => part.has(id))) ?? centers[i]! : capital));
      parts = split(cells, centers, areas);
    }
    const towns = parts.map((part, i) => (i ? middle(part, free.filter((id) => part.has(id))) : part.has(capital) ? capital : undefined));
    const size = Math.min(...parts.map((part) => part.size));
    if (size > bestSize && towns.every((town) => town !== undefined)) [best, bestSize] = [parts.map((part, i) => ({ cells: part, town: towns[i]! })), size];
  }
  if (bestSize < SMALLEST) throw new Refusal(`${name}: область в ${bestSize} клеток, а нужно не меньше ${SMALLEST}`);
  return best;
}
