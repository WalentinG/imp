// Делёж земли: и материка на страны, и страны на области.
import { distances, type CellId, type Cells } from './field.ts';

const ROUNDS = 100;

/**
 * Клетка достаётся тому центру, до которого путь минус вес центра меньше; вес подбирается, пока площади не станут нужными.
 * Кусок всегда цельный: у клетки и у предыдущей на пути к центру хозяин один. Ответ — куски в порядке центров.
 */
export function split(land: Cells, centers: readonly CellId[], areas: readonly number[], cost?: (id: CellId) => number): Set<CellId>[] {
  const cells = [...land];
  const ways = centers.map((c) => {
    const far = distances(land, c, cost);
    return Float64Array.from(cells, (id) => far.get(id) ?? NaN);
  });
  const weights = centers.map(() => 0);
  let best = new Uint8Array(0);
  let bestMiss = Infinity;
  for (let round = 0; round < ROUNDS && bestMiss >= 1; round++) {
    const owner = new Uint8Array(cells.length);
    const have = centers.map(() => 0);
    for (let i = 0; i < cells.length; i++) {
      let min = 0;
      let least = ways[0]![i]! - weights[0]!;
      for (let c = 1; c < centers.length; c++) {
        const way = ways[c]![i]! - weights[c]!;
        if (way < least) {
          min = c;
          least = way;
        }
      }
      owner[i] = min;
      have[min]!++;
    }
    const miss = Math.max(...have.map((n, c) => Math.abs(n - areas[c]!)));
    if (miss < bestMiss) [best, bestMiss] = [owner, miss];
    const step = 4 / (1 + round / 20);
    have.forEach((n, c) => (weights[c]! += step * (1 - n / areas[c]!)));
  }
  return centers.map((_, c) => new Set(cells.filter((_, i) => best[i] === c)));
}
