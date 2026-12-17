// Что карта получает из партии: земля без закрытых клеток и снимок державы с русскими именами городов. DOM здесь нет.
import { viewFor, type Game, type Grid, type PowerId } from '@imp/rules';
import { zoneCell } from '@imp/rules/board';
import { SHIP_KINDS, type ShipKind } from '@imp/rules/content';
import { NAVY, might, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { seenOf } from './draft.ts';
import { maskGrid } from './landMask.ts';
import { WORDS, powerName } from './words.ts';

const NAMES = new Map(Object.entries({ ...WORDS.town, ...WORDS.country, ...WORDS.tribe }).map(([id, name]) => [id.toLowerCase(), name]));
/** Имя города; незнакомое остаётся как есть. */
const townName = (id: string): string => NAMES.get(id.toLowerCase()) ?? id;

/** Снимок движка: контракт — `docs/board-contract.md`, раздел 4. */
export type Snapshot = ReturnType<typeof viewFor>;

/** Флот снимка и вид его сильнейшего корабля: его картинку рисует карта. */
export type MapFleet = Snapshot['fleets'][number] & { readonly kind?: ShipKind };

/** Снимок для карты: чья это страна, что написать на земле каждого владельца, по строкам, и какой корабль у флота. */
export interface MapBoard extends Omit<Snapshot, 'fleets'> {
  fleets: MapFleet[];
  readonly me: PowerId;
  readonly names: Readonly<Record<string, readonly string[]>>;
}

/** Имена только тех, чья земля есть в снимке: незнакомого племени в нём нет. У колонии второй строкой — хозяин. */
const landNames = ({ owners, colonies }: Snapshot): MapBoard['names'] =>
  Object.fromEntries([...new Set(Object.values(owners))].map((id) => [id, colonies[id] ? [powerName(id), `колония: ${powerName(colonies[id])}`] : [powerName(id)]]));

/** Вид сильнейшего корабля: мощь каждого считает движок (Щ24); при равенстве — тот, что позже в `SHIP_KINDS`. */
export function strongest(ships: readonly Pick<Ship, 'kind' | 'damage'>[]): ShipKind | undefined {
  const rank = (a: Pick<Ship, 'kind' | 'damage'>, b: Pick<Ship, 'kind' | 'damage'>): number => might([b]) - might([a]) || SHIP_KINDS.indexOf(b.kind) - SHIP_KINDS.indexOf(a.kind);
  return [...ships].sort(rank)[0]?.kind;
}

/** Виды кораблей берутся из партии глазами игрока: чего он не видит, того здесь нет. */
function fleetsOf(game: Game, me: PowerId, fleets: Snapshot['fleets']): MapFleet[] {
  const { board, state } = seenOf({ game, me });
  const { ships } = state.modules[NAVY] as NavyState;
  const { capitals } = state.modules[POLITICS] as PoliticsState;
  const place = ({ owner, at }: Ship) => board.cells[at === undefined ? capitals[owner] ?? -1 : zoneCell(board, at)];
  return fleets.map((fleet) => {
    const kind = strongest(ships.filter((s) => s.owner === fleet.owner && place(s)?.x === fleet.x && place(s)?.y === fleet.y));
    return kind ? { ...fleet, kind } : fleet;
  });
}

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
    board: { ...board, me, names: landNames(board), fleets: fleetsOf(game, me, board.fleets), towns: board.towns.map((t) => ({ ...t, name: townName(t.name) })) },
  };
}

/** Середина своей страны; null — земли не осталось. */
export function middleOf(game: Game, board: Snapshot, me: PowerId): { x: number; y: number } | null {
  const mine = game.board.cells.filter(({ province }) => province != null && board.owners[province] === me);
  const mean = (of: 'x' | 'y'): number => mine.reduce((sum, cell) => sum + cell[of], 0) / mine.length;
  return mine.length ? { x: mean('x'), y: mean('y') } : null;
}
