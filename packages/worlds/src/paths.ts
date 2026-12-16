// Ь21г, Ь21д: порты державы и сколько ходов инженер ведёт дорогу до каждой её клетки.
import type { Board, CellId } from '@imp/rules/board';
import { NO_PORT_TERRAIN, roadWork } from '@imp/rules/content';

/** Порт стоит как пять дорог. */
const PORT_TURNS = 5;

/** Клетки воды, с которых ловит порт: своя и шесть соседних; вода — море или река. */
export const watersAt = (board: Board, id: CellId): number =>
  [id, ...board.cells[id]!.neighbors].filter((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river).length;

/** Лучшее место порта области, на реке или у моря (Г21): где больше воды, при равенстве — выше и левее; null — воды нет. */
function portOf(board: Board, province: number): CellId | null {
  let best: CellId | null = null;
  for (const id of board.provinces.get(province)!.cells) {
    const { code, river, neighbors } = board.cells[id]!;
    if (NO_PORT_TERRAIN.includes(code) || !(river || neighbors.some((n) => board.cells[n]!.terrain!.water))) continue;
    if (best === null || watersAt(board, id) > watersAt(board, best)) best = id;
  }
  return best;
}

export interface Paths {
  /** Столица и порты прочих областей. */
  readonly ports: readonly CellId[];
  /** Путь до клетки: ходы инженера от столицы или от порта. */
  readonly turns: ReadonlyMap<CellId, number>;
}

export function pathsOf(board: Board, provinces: readonly number[], capital: CellId): Paths {
  const own = new Set(provinces.flatMap((p) => board.provinces.get(p)!.cells));
  const others = provinces.filter((p) => p !== board.cells[capital]!.province).map((p) => portOf(board, p)).filter((id) => id !== null);
  const turns = new Map<CellId, number>([...others.map((id) => [id, PORT_TURNS] as const), [capital, 0]]);
  const open = new Set(turns.keys());
  for (const id of open) {
    // Клетку, до которой нашёлся путь короче, обходим заново.
    open.delete(id);
    for (const n of board.cells[id]!.neighbors) {
      if (!own.has(n)) continue;
      const way = turns.get(id)! + roadWork(board.cells[id]!.code, board.cells[n]!.code).turns;
      if (way >= (turns.get(n) ?? Infinity)) continue;
      turns.set(n, way);
      open.add(n);
    }
  }
  return { ports: [capital, ...others], turns };
}
