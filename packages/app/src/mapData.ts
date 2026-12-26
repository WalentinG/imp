// Что карта получает из партии: земля без закрытых клеток и снимок державы с русскими именами городов. DOM здесь нет.
import { shipCell, viewFor, type Game, type Grid, type PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { REGIMENTS, REGIMENT_KINDS, SHIP_KINDS, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { ARMY, medalsOf, strengthOf, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { NAVY, might, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, nativesOf, type PoliticsState } from '@imp/rules/modules/politics';
import { minorGreys } from './countryColors.ts';
import { seenOf } from './draft.ts';
import { lookOf } from './economyArt.ts';
import { maskGrid } from './landMask.ts';
import { WORDS, powerName } from './words.ts';

const NAMES = new Map(Object.entries({ ...WORDS.town, ...WORDS.country, ...WORDS.tribe }).map(([id, name]) => [id.toLowerCase(), name]));
/** Имя города; незнакомое остаётся как есть. */
const townName = (id: string): string => NAMES.get(id.toLowerCase()) ?? id;

/** Снимок движка: контракт — `docs/board-contract.md`, раздел 4. */
export type Snapshot = ReturnType<typeof viewFor>;

/** Флот снимка и вид его сильнейшего корабля: его картинку рисует карта. */
export type MapFleet = Snapshot['fleets'][number] & { readonly kind?: ShipKind };
/** Полки снимка и вид сильнейшего из них. */
export type MapArmy = Snapshot['armies'][number] & { readonly kind?: RegimentKind };

/** Снимок для карты: чья это страна, что написать на земле каждого владельца, по строкам, какой корабль у флота и какой полк у войска. */
export interface MapBoard extends Omit<Snapshot, 'fleets' | 'armies' | 'towns'> {
  /** `name` — подпись по-русски, `id` — имя из движка: по нему карта узнаёт свою картинку столицы. `taken` — городом владеет держава: селения племени на нём уже нет. */
  towns: (Snapshot['towns'][number] & { readonly id: string; readonly taken?: true })[];
  fleets: MapFleet[];
  armies: MapArmy[];
  readonly me: PowerId;
  readonly names: Readonly<Record<string, readonly string[]>>;
  /** Краски, которые карта берёт вместо своих: серые малых стран. */
  readonly colors: Readonly<Record<string, string>>;
}

/** Имена только тех, чья земля есть в снимке: незнакомого племени в нём нет. У колонии второй строкой — хозяин. */
const landNames = ({ owners, colonies }: Snapshot): MapBoard['names'] =>
  Object.fromEntries([...new Set(Object.values(owners))].map((id) => [id, colonies[id] ? [powerName(id), `колония: ${powerName(colonies[id])}`] : [powerName(id)]]));

/** Вид сильнейшего корабля: мощь каждого считает движок (Щ24); при равенстве — тот, что позже в `SHIP_KINDS`. */
export function strongest(ships: readonly Pick<Ship, 'kind' | 'damage'>[]): ShipKind | undefined {
  const rank = (a: Pick<Ship, 'kind' | 'damage'>, b: Pick<Ship, 'kind' | 'damage'>): number => might([b]) - might([a]) || SHIP_KINDS.indexOf(b.kind) - SHIP_KINDS.indexOf(a.kind);
  return [...ships].sort(rank)[0]?.kind;
}

/** Вид сильнейшего полка: огонь и удар, умноженные на его силу (раздел 2 свода); при равенстве — тот, что позже в `REGIMENT_KINDS`. */
export function strongestRegiment(regiments: readonly Pick<Regiment, 'kind' | 'losses' | 'points'>[]): RegimentKind | undefined {
  const power = ({ kind, losses, points }: Pick<Regiment, 'kind' | 'losses' | 'points'>): number => (REGIMENTS[kind].fire + REGIMENTS[kind].melee) * strengthOf(losses, medalsOf(points));
  return [...regiments].sort((a, b) => power(b) - power(a) || REGIMENT_KINDS.indexOf(b.kind) - REGIMENT_KINDS.indexOf(a.kind))[0]?.kind;
}

/** Как и у кораблей, виды — из партии глазами игрока. */
function armiesOf(game: Game, me: PowerId, armies: Snapshot['armies']): MapArmy[] {
  const { board, state } = seenOf({ game, me });
  const { regiments } = state.modules[ARMY] as ArmyState;
  return armies.map((army) => {
    const province = cellAt(board, army.x, army.y)?.province;
    const kind = strongestRegiment(regiments.filter((r) => r.owner === army.owner && r.province === province));
    return kind ? { ...army, kind: lookOf(kind) } : army;
  });
}

/** Виды кораблей берутся из партии глазами игрока: чего он не видит, того здесь нет. */
function fleetsOf(game: Game, me: PowerId, fleets: Snapshot['fleets']): MapFleet[] {
  const seen = seenOf({ game, me });
  const { board, state } = seen;
  const berth = shipCell(seen, me);
  const { ships } = state.modules[NAVY] as NavyState;
  const { capitals } = state.modules[POLITICS] as PoliticsState;
  const place = (ship: Ship) => board.cells[berth(ship) ?? capitals[ship.owner] ?? -1];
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

/** Чей народ живёт в открытых областях Нового Света: по нему карта рисует селение, а не европейский замок. */
const natives = (game: Game, { owners }: Snapshot): Record<string, string> => Object.fromEntries(Object.entries(nativesOf(game.state.settings)).filter(([province]) => province in owners));

/** `hidden` — закрытые клетки; обычно те, что в снимке. */
export function mapData(game: Game, me: PowerId, hidden?: readonly string[]): MapData {
  const board = viewFor(game, me);
  const { version, layout, w, h, seed, cells, provinces, rivers, provinceSquares, riverSquares, cellSize, edgeX, edgeY } = maskGrid(game.grid, hidden ?? board.hidden) as Grid & Record<string, unknown>;
  const land = { version, layout, w, h, seed, cells, provinces, rivers, provinceSquares, riverSquares, cellSize, edgeX, edgeY, art: { tribes: natives(game, board) } };
  return {
    grid: Object.fromEntries(Object.entries(land).filter(([, v]) => v !== undefined)) as unknown as Grid,
    board: { ...board, me, names: landNames(board), colors: Object.fromEntries(minorGreys(game.state.settings)), armies: armiesOf(game, me, board.armies), fleets: fleetsOf(game, me, board.fleets), towns: board.towns.map((t) => ({ ...t, id: t.name, name: townName(t.name), ...(game.state.settings.powers.includes(board.owners[t.province] ?? '') && { taken: true as const }) })) },
  };
}

/** Середина своей страны; null — земли не осталось. */
export function middleOf(game: Game, board: Snapshot, me: PowerId): { x: number; y: number } | null {
  const mine = game.board.cells.filter(({ province }) => province != null && board.owners[province] === me);
  const mean = (of: 'x' | 'y'): number => mine.reduce((sum, cell) => sum + cell[of], 0) / mine.length;
  return mine.length ? { x: mean('x'), y: mean('y') } : null;
}
