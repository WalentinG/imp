// Что карта получает из партии: земля без закрытых клеток и снимок державы с русскими именами городов. DOM здесь нет.
import { viewFor, type Game, type Grid, type PowerId } from '@imp/rules';
import { maskGrid } from './landMask.ts';
import { WORDS, powerName } from './words.ts';

const NAMES = new Map(Object.entries({ ...WORDS.town, ...WORDS.country, ...WORDS.tribe }).map(([id, name]) => [id.toLowerCase(), name]));
/** Имя города; незнакомое остаётся как есть. */
const townName = (id: string): string => NAMES.get(id.toLowerCase()) ?? id;

/** Снимок движка: контракт — `docs/board-contract.md`, раздел 4. */
export type Snapshot = ReturnType<typeof viewFor>;

/** Снимок для карты: чья это страна и что написать на земле каждого владельца, по строкам. */
export interface MapBoard extends Snapshot {
  readonly me: PowerId;
  readonly names: Readonly<Record<string, readonly string[]>>;
}

/** Имена только тех, чья земля есть в снимке: незнакомого племени в нём нет. У колонии второй строкой — хозяин. */
const landNames = ({ owners, colonies }: Snapshot): MapBoard['names'] =>
  Object.fromEntries([...new Set(Object.values(owners))].map((id) => [id, colonies[id] ? [powerName(id), `колония: ${powerName(colonies[id])}`] : [powerName(id)]]));

export interface MapData {
  /** Только земля: города, дороги и отряды карта берёт из снимка. */
  readonly grid: Grid;
  readonly board: MapBoard;
}

/** `hidden` — закрытые клетки; обычно те, что в снимке. */
export function mapData(game: Game, me: PowerId, hidden?: readonly string[]): MapData {
  const board = viewFor(game, me);
  const { version, layout, w, h, seed, cells, provinces, rivers, provinceSquares, riverSquares, cellSize, edgeY } = maskGrid(game.grid, hidden ?? board.hidden) as Grid & Record<string, unknown>;
  const land = { version, layout, w, h, seed, cells, provinces, rivers, provinceSquares, riverSquares, cellSize, edgeY };
  return {
    grid: Object.fromEntries(Object.entries(land).filter(([, v]) => v !== undefined)) as unknown as Grid,
    board: { ...board, me, names: landNames(board), towns: board.towns.map((t) => ({ ...t, name: townName(t.name) })) },
  };
}

/** Середина своей страны; null — земли не осталось. */
export function middleOf(game: Game, board: Snapshot, me: PowerId): { x: number; y: number } | null {
  const mine = game.board.cells.filter(({ province }) => province != null && board.owners[province] === me);
  const mean = (of: 'x' | 'y'): number => mine.reduce((sum, cell) => sum + cell[of], 0) / mine.length;
  return mine.length ? { x: mean('x'), y: mean('y') } : null;
}
