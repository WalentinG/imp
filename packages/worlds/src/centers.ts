// Ь9: столицы и центры — как можно дальше друг от друга.
import { NEIGHBORS, distances, type CellId, type Cells } from './field.ts';
import { pick, type Random } from './random.ts';

/**
 * Ставит `count` точек на клетки `allowed`, дальше от занятых `taken` и друг от друга; путь — по клеткам `field`.
 * Сперва по одной, потом каждая переезжает, пока ей есть куда отойти дальше.
 */
export function spread(random: Random, field: Cells, allowed: readonly CellId[], count: number, taken: readonly CellId[] = []): CellId[] {
  const known = new Map<CellId, Map<CellId, number>>();
  const from = (id: CellId): Map<CellId, number> => {
    if (!known.has(id)) known.set(id, distances(field, id));
    return known.get(id)!;
  };
  const room = (id: CellId, others: readonly CellId[]): number => Math.min(...others.map((o) => from(o).get(id)!));
  const farthest = (others: readonly CellId[]): CellId => allowed.reduce((a, b) => (room(b, others) > room(a, others) ? b : a));
  const points = taken.length ? [] : [pick(random, allowed)];
  while (points.length < count) points.push(farthest([...taken, ...points]));
  for (let moved = true, round = 0; moved && round < 50; round++) {
    moved = false;
    points.forEach((point, i) => {
      const others = [...taken, ...points.filter((_, j) => j !== i)];
      const better = farthest(others);
      if (room(better, others) <= room(point, others)) return;
      points[i] = better;
      moved = true;
    });
  }
  return points;
}

export const coastOf = (land: Cells): CellId[] => [...land].filter((id) => NEIGHBORS[id]!.some((n) => !land.has(n)));
