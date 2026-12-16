// Поле мира: размер, соседство и расстояния. Клетка — её номер y * W + x, как в board правил.
import { neighborCoords } from '@imp/rules/board';

/** Ь7: вся сетка. С запада на восток: Новый Свет, океан, Старый Свет. */
export const W = 86;
export const H = 33;
/** Столбцы Нового Света — до этого, столбцы Старого — с `OLD`; между ними океан. */
export const NEW = 16;
export const OLD = 40;

export type CellId = number;
export type Cells = ReadonlySet<CellId>;

export const ALL: readonly CellId[] = Array.from({ length: W * H }, (_, id) => id);
/** Поле в столбцах от `from` до `to`, не считая последнего. */
export const field = (from: number, to: number): CellId[] => ALL.filter((id) => id % W >= from && id % W < to);
export const xy = (id: CellId): [number, number] => [id % W, Math.floor(id / W)];

export const NEIGHBORS: readonly (readonly CellId[])[] = ALL.map((id) =>
  neighborCoords(...xy(id)).filter(([x, y]) => x >= 0 && x < W && y >= 0 && y < H).map(([x, y]) => y * W + x));

/** Мир с таким номером построить нельзя; текст говорит почему. */
export class Refusal extends Error {}

/** Длина кратчайшего пути от `from` до каждой клетки `cells`, не выходя из них; `cost` — цена входа в клетку. */
export function distances(cells: Cells, from: CellId, cost?: (id: CellId) => number): Map<CellId, number> {
  const far = new Map([[from, 0]]);
  // Все шаги равны: первый найденный путь и есть кратчайший. Новые клетки Map обходит сама.
  if (!cost) {
    for (const [a, steps] of far) for (const b of NEIGHBORS[a]!) if (cells.has(b) && !far.has(b)) far.set(b, steps + 1);
    return far;
  }
  let wave = new Set([from]);
  while (wave.size) {
    const next = new Set<CellId>();
    for (const a of wave)
      for (const b of NEIGHBORS[a]!) {
        const way = far.get(a)! + cost(b);
        if (!cells.has(b) || way >= (far.get(b) ?? Infinity)) continue;
        far.set(b, way);
        next.add(b);
      }
    wave = next;
  }
  return far;
}
