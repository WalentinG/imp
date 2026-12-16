// Ь46: Португалия — полоса у моря, отрезанная от общей с Испанией земли.
import { coastOf } from './centers.ts';
import { ALL, NEIGHBORS, Refusal, distances, type CellId, type Cells } from './field.ts';
import { around, roomy, stretch } from './shape.ts';

/** Столицы Испании и Португалии не ближе стольких шагов. */
export const APART = 7;
/** Клетка в глубине суши — как столько лишних шагов вдоль берега: чем больше, тем полоса уже. Узкая не вышла — пробуется шире. */
const INLAND = [3, 1, 0] as const;

interface Cut {
  readonly capital: CellId;
  readonly cells: Cells;
  readonly rest: Cells;
}

/** Полоса в `size` клеток от `capital`: сперва ближние к ней и к морю. */
function strip(land: Cells, capital: CellId, size: number, depth: ReadonlyMap<CellId, number>, inland: number): Cells | undefined {
  const far = distances(land, capital);
  const price = (id: CellId): number => far.get(id)! + inland * depth.get(id)!;
  const cells = new Set<CellId>();
  const open = new Set([capital]);
  while (cells.size < size) {
    if (!open.size) return undefined;
    const next = [...open].reduce((a, b) => (price(b) < price(a) ? b : a));
    open.delete(next);
    cells.add(next);
    for (const n of NEIGHBORS[next]!) if (land.has(n) && !cells.has(n)) open.add(n);
  }
  return cells;
}

/** Делит `iberia` со столицей Испании `spain`; из возможных полос — та, у которой больше берега и меньше чужих соседей, а Испания остаётся кучной. */
export function cutPortugal(iberia: Cells, spain: CellId, size: number, land: Cells): Cut {
  const depth = new Map<CellId, number>();
  for (let wave = coastOf(land), step = 0; wave.length; step++) {
    for (const id of wave) depth.set(id, step);
    wave = [...new Set(wave.flatMap((id) => NEIGHBORS[id]!))].filter((id) => land.has(id) && !depth.has(id));
  }
  const steps = distances(new Set(ALL), spain);
  const foreign = new Set([...land].filter((id) => !iberia.has(id)));
  const ring = (id: CellId, own: Cells): boolean => NEIGHBORS[id]!.every((n) => !land.has(n) || own.has(n));
  // Вокруг столицы Испании земля остаётся её.
  const free = new Set([...iberia].filter((id) => id !== spain && !NEIGHBORS[spain]!.includes(id)));
  const starts = [...free].filter((id) => depth.get(id) === 0 && steps.get(id)! >= APART && ring(id, free));
  let best: Cut | undefined;
  let bestScore = -Infinity;
  for (const inland of INLAND) {
    for (const capital of starts) {
      const cells = strip(free, capital, size, depth, inland);
      if (!cells || !ring(capital, cells)) continue;
      const rest = new Set([...iberia].filter((id) => !cells.has(id)));
      if (distances(rest, spain).size < rest.size || !roomy(rest, spain) || !roomy(cells, capital)) continue;
      const border = [...around(cells, 1)].filter((id) => foreign.has(id)).length;
      const score = [...cells].filter((id) => depth.get(id) === 0).length - 3 * border - 10 * stretch(rest);
      if (score > bestScore) [best, bestScore] = [{ capital, cells, rest }, score];
    }
    if (best) return best;
  }
  throw new Refusal('portugal: рядом с Испанией нет места у моря');
}
