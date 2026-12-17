// Поле мира: размер, соседство и расстояния. Клетка — её номер y * W + x, как в board правил.
import { neighborCoords } from '@imp/rules/board';

/** Ь7: вся сетка. С запада на восток: Новый Свет, океан, Старый Свет, второй океан; за ним по кругу снова Новый Свет. */
export const W = 140;
export const H = 33;
/** Столбцы Нового Света — до `NEW`, Старого — с `OLD` и до `EAST`; остальное — океаны, оба одной ширины. */
export const NEW = 46;
export const OLD = 70;
export const EAST = 116;

export type CellId = number;
export type Cells = ReadonlySet<CellId>;

export const ALL: readonly CellId[] = Array.from({ length: W * H }, (_, id) => id);
/** Поле в столбцах от `from` до `to`, не считая последнего. */
export const field = (from: number, to: number): CellId[] => ALL.filter((id) => id % W >= from && id % W < to);
export const xy = (id: CellId): [number, number] => [id % W, Math.floor(id / W)];

export const NEIGHBORS: readonly (readonly CellId[])[] = ALL.map((id) =>
  neighborCoords(...xy(id)).filter(([, y]) => y >= 0 && y < H).map(([x, y]) => y * W + ((x + W) % W)));

/** Мир с таким номером построить нельзя; текст говорит почему. */
export class Refusal extends Error {}

// Общие для всех обходов: порядок обхода и шаги до клетки (−1 — не дошли). После обхода `steps` снова вся из −1.
const order = new Int32Array(ALL.length);
const steps = new Int16Array(ALL.length).fill(-1);

/** Обход в ширину от `from` по клеткам `cells`; `visit` получает клетку и шаги до неё в порядке обхода. */
function sweep(cells: Cells, from: CellId, visit: (id: CellId, far: number) => void): void {
  let size = 1;
  order[0] = from;
  steps[from] = 0;
  for (let i = 0; i < size; i++) {
    const a = order[i]!;
    const next = steps[a]! + 1;
    for (const b of NEIGHBORS[a]!)
      if (steps[b] === -1 && cells.has(b)) {
        steps[b] = next;
        order[size++] = b;
      }
  }
  for (let i = 0; i < size; i++) {
    const id = order[i]!;
    visit(id, steps[id]!);
    steps[id] = -1;
  }
}

/** Сумма шагов от `from` до всех клеток `cells`, куда есть путь. */
export function stepsSum(cells: Cells, from: CellId): number {
  let sum = 0;
  sweep(cells, from, (_, far) => (sum += far));
  return sum;
}

/** Длина кратчайшего пути от `from` до каждой клетки `cells`, не выходя из них; `cost` — цена входа в клетку. */
export function distances(cells: Cells, from: CellId, cost?: (id: CellId) => number): Map<CellId, number> {
  // Все шаги равны: первый найденный путь и есть кратчайший.
  if (!cost) {
    const far = new Map<CellId, number>();
    sweep(cells, from, (id, way) => far.set(id, way));
    return far;
  }
  const far = new Map([[from, 0]]);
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
