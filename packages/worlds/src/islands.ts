// Ь50: четыре острова Нового Света — два больших и два поменьше, между ними пролив.
import { H, NEIGHBORS, NEW, field, xy, type CellId, type Cells } from './field.ts';
import { MARGIN, grow, type Point } from './land.ts';
import type { Random } from './random.ts';

/** Клеток земли на одно племя, в среднем. */
export const AREA = 70;
/** Сколько племён на острове. Порядок — порядок углов: большие острова стоят наискосок. */
const TRIBES_ON = [3, 3, 2, 2] as const;
/** Середины островов: большие, потом малые. */
const CENTERS: readonly Point[] = [[12, 9], [33, 23], [34, 8], [12, 25]];
/** На сколько столбцов и рядов середина отходит от своего места. */
const SWAY = [2, 1] as const;
/** Между островами не меньше стольких клеток моря. */
export const STRAIT = 3;

export interface Island {
  readonly cells: Cells;
  readonly tribes: number;
}

const OPEN = field(MARGIN, NEW).filter((id) => xy(id)[1] >= MARGIN && xy(id)[1] < H - MARGIN);

export function makeIslands(random: Random): Island[] {
  const [over, across] = [random() < 0.5, random() < 0.5];
  const sway = (far: number): number => Math.floor(random() * (2 * far + 1)) - far;
  let shut = new Set<CellId>();
  return TRIBES_ON.map((tribes, i) => {
    const [x, y] = CENTERS[i]!;
    const center: Point = [(across ? NEW - 1 - x : x) + sway(SWAY[0]), (over ? H - 1 - y : y) + sway(SWAY[1])];
    const cells = grow(random, new Set(OPEN.filter((id) => !shut.has(id))), AREA * tribes, 0, center, (dx, dy) => (dx * dx) / 160 + (dy * dy) / 110);
    let near = new Set(cells);
    for (let step = 0; step < STRAIT; step++) near = new Set([...near].flatMap((id) => [id, ...NEIGHBORS[id]!]));
    shut = new Set([...shut, ...near]);
    return { cells, tribes };
  });
}
