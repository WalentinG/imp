// Что видно по куску земли: форма, берег, соседи.
import { NEIGHBORS, distances, xy, type CellId, type Cells } from './field.ts';

/** Ь45: растянутость. У круга 1, у полосы вдвое длиннее ширины — около 1,3, дальше больше. */
export function stretch(cells: Cells): number {
  const points = [...cells].map((id) => {
    const [x, y] = xy(id);
    return [x + (y & 1) / 2, y] as const;
  });
  const mean = (i: 0 | 1): number => points.reduce((sum, p) => sum + p[i], 0) / points.length;
  const [cx, cy] = [mean(0), mean(1)];
  return (2 * Math.PI * points.reduce((sum, [x, y]) => sum + (x - cx) ** 2 + (y - cy) ** 2, 0)) / points.length ** 2;
}

/** Клетки не дальше `steps` шагов от куска, с ним самим. */
export function around(cells: Cells, steps: number): Set<CellId> {
  let out = new Set(cells);
  for (let i = 0; i < steps; i++) out = new Set([...out].flatMap((id) => [id, ...NEIGHBORS[id]!]));
  return out;
}

export const meets = (a: Cells, b: Cells): boolean => [...a].some((id) => b.has(id));

/** Ь15: не дальше трёх шагов от столицы, вне её кольца, хватает земли лесу и холмам — с запасом на город и гору. */
export const roomy = (cells: Cells, capital: CellId): boolean => [...distances(cells, capital).values()].filter((steps) => steps > 1 && steps <= 3).length >= 6;
