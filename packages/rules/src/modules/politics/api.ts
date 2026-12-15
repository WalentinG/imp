// Что другие модули видят у politics: кто владеет областью и где столица.
import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board, CellId, ProvinceId } from '../../board/index.ts';

export const POLITICS = 'politics';

export interface PoliticsState {
  /** Владелец области. Области без записи ничьи. */
  owners: Record<ProvinceId, PowerId>;
  /** Клетка столицы державы. */
  capitals: Record<PowerId, CellId>;
}

type State = DeepReadonly<PoliticsState>;

/** Владелец клетки; null — море или ничья область. */
export function ownerOf(board: Board, state: State, cell: CellId): PowerId | null {
  const province = board.cells[cell]?.province ?? 0;
  return state.owners[province] ?? null;
}

export function capitalOf(state: State, power: PowerId): CellId {
  const cell = state.capitals[power];
  if (cell === undefined) throw new Error(`У державы ${power} нет столицы`);
  return cell;
}

/** Клетки державы по возрастанию номера. */
export function cellsOf(board: Board, state: State, power: PowerId): CellId[] {
  return board.cells.filter((c) => state.owners[c.province] === power).map((c) => c.id);
}
