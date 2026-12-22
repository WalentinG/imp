// Приказы полкам и кораблям в черновике: `march`, `attack`, `sail`, `mission`. DOM здесь нет.
// Правило замены: у полка и у корабля один приказ за ход (движок берёт первый, а приказ с занятым именем отбрасывает целиком),
// поэтому новый приказ забирает свои полки или корабли из прежних; приказ, оставшийся без имён, уходит.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { borders, cellAt, coastTouches, seaZones, type Cell } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { NAVY, seaCell, type NavyState, type Ship } from '@imp/rules/modules/navy';
import type { Courage } from '@imp/rules/content';
import { POLITICS, capitalOf, rulerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { check, type Draft } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import { hiddenCells } from './unknown.ts';

/** Поле приказа с именами: полки или корабли. */
export type Key = 'regiments' | 'ships';
export type Point = { readonly x: number; readonly y: number };

const names = (order: Order, key: Key): readonly string[] => (Array.isArray(order[key]) ? (order[key] as string[]) : []);
const keyOf = (order: Order): Key => (Array.isArray(order.ships) ? 'ships' : 'regiments');

/** Одна смена смелости (`courage.ts`): корабли делают то же, что делали, и всё ещё ждут приказа. */
export const isStance = (order: Order): boolean => order.stance === true;

/** Приказ из черновика, в котором назван полк или корабль; смена смелости — не приказ. */
export const forceOrderOf = (draft: Draft, key: Key, name: string): Order | undefined => draft.find((o) => !isStance(o) && names(o, key).includes(name));

/** Убрать приказ целиком. */
export const dropForce = (draft: Draft, order: Order): Draft => draft.filter((o) => o !== order);

/** Положить приказ полкам или кораблям: его имена уходят из прежних приказов, пустые приказы — из черновика. */
export function putForce(draft: Draft, order: Order): Draft {
  const key = keyOf(order);
  const taken = new Set(names(order, key));
  const rest = draft.flatMap((o) => {
    const left = names(o, key).filter((name) => !taken.has(name));
    if (left.length === names(o, key).length) return [o];
    return left.length ? [{ ...o, [key]: left }] : [];
  });
  return [...rest, order];
}

export const march = (power: PowerId, regiments: readonly string[], to: number): Order => ({ power, order: 'march', regiments, to });
export const attack = (power: PowerId, regiments: readonly string[], to: number): Order => ({ power, order: 'attack', regiments, to });
/** `to` — клетка моря или `'home'`. */
export const sail = (power: PowerId, ships: readonly string[], to: Point | 'home'): Order => ({ power, order: 'sail', ships, to: to === 'home' ? to : [to.x, to.y] });
/** Стоянка `anchor`, дозор `patrol`, высадка `landing` у области `to`; блокада — `blockade`. */
export const mission = (power: PowerId, ships: readonly string[], kind: 'anchor' | 'patrol' | 'landing', to?: number): Order => ({
  power,
  order: 'mission',
  ships,
  kind,
  ...(to === undefined ? {} : { to }),
});

/** Щ20: блокада порта врага на клетке `port`. */
export const blockade = (power: PowerId, ships: readonly string[], port: Point): Order => ({ power, order: 'mission', ships, kind: 'blockade', port: [port.x, port.y] });

/** Щ24: приказ с этой смелостью; обычную движок возьмёт сам. */
export function braved(order: Order, courage: Courage): Order {
  const { courage: _was, ...rest } = order;
  return courage === 'normal' ? (rest as Order) : ({ ...rest, courage } as Order);
}

export interface Forces {
  /** Свои полки области этой клетки (Ш1: полк стоит в области). */
  readonly regiments: readonly Regiment[];
  /** Свои корабли: на клетке моря — те, что в её зоне; на клетке своей столицы — те, что дома. */
  readonly ships: readonly Ship[];
}

/** С черновиком — как на карте: полки и корабли с приказом стоят уже на новом месте. */
export function forcesAt(seen: Game, me: PowerId, cell: Cell, draft: Draft = []): Forces {
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const { ships } = seen.state.modules[NAVY] as NavyState;
  const zone = seaZones(seen.board).zoneOf.get(cell.id);
  const home = !zone && capitalOf(seen.state.modules[POLITICS] as PoliticsState, me) === cell.id;
  const land = !!cell.province && !cell.terrain?.water;
  /** По приказу: имя → стоит ли оно здесь. */
  const moved = new Map<string, boolean>();
  for (const { key, names: all, to } of draftMarks(seen, me, draft)) {
    const there = cellAt(seen.board, to.x, to.y)!;
    const here = key === 'ships' ? (zone ? seaZones(seen.board).zoneOf.get(there.id) === zone : there.id === cell.id) : land && there.province === cell.province;
    if (key !== 'unit') for (const name of all) moved.set(name, here);
  }
  return {
    regiments: regiments.filter((r) => r.owner === me && (moved.get(r.id) ?? (land && r.province === cell.province))),
    ships: ships.filter((s) => s.owner === me && (moved.get(s.id) ?? (zone ? s.at === zone : home && s.at === undefined))),
  };
}

export interface Reach {
  /** Куда приказ можно отдать: по клетке на цель, их подсвечивает карта. */
  readonly open: readonly Point[];
  /** Можно ли хоть куда-то; иначе — причина отказа у первой цели. */
  readonly verdict: Verdict;
}

function reach(seen: Game, targets: readonly (readonly [Order, Cell])[]): Reach {
  const answers = targets.map(([order, cell]) => [check(seen, order), cell] as const);
  const open = answers.filter(([verdict]) => verdict.ok).map(([, { x, y }]) => ({ x, y }));
  return { open, verdict: open.length ? { ok: true } : (answers[0]?.[0] ?? { ok: false, reason: 'некуда' }) };
}

/** Области как цели приказа: клетка области — её город, а без города или с закрытым городом — первая открытая клетка суши; закрытых целиком областей здесь нет (Й16). Сперва те, что `first`: их отказ важнее. */
function provinces(seen: Game, me: PowerId, make: (to: number) => Order, first: (province: number) => boolean): Reach {
  const { board } = seen;
  const hidden = hiddenCells(seen, me);
  const all = [...board.provinces.values()].filter((p) => p.id !== 0).sort((a, b) => Number(first(b.id)) - Number(first(a.id)));
  return reach(seen, all.flatMap((p) => {
    const open = p.cells.filter((id) => !hidden.has(id));
    const shown = open.find((id) => id === p.town) ?? open.find((id) => !board.cells[id]!.terrain?.water) ?? open[0];
    return shown === undefined ? [] : [[make(p.id), board.cells[shown]!] as const];
  }));
}

/** Куда полки могут перейти: свои области. */
export const marchReach = (seen: Game, me: PowerId, regiments: readonly Regiment[]): Reach =>
  provinces(seen, me, (to) => march(me, regiments.map((r) => r.id), to), (p) => regiments.every((r) => r.province !== p));

/** Какие области полки могут атаковать, по суше и через море; отказ — у соседней чужой области. */
export const attackReach = (seen: Game, me: PowerId, regiments: readonly Regiment[]): Reach =>
  provinces(seen, me, (to) => attack(me, regiments.map((r) => r.id), to), (p) => rulerOf(seen.state.modules[POLITICS] as PoliticsState, p) !== me && regiments.some((r) => borders(seen.board, r.province, p)));

/** У каких областей корабли могут встать на высадку; отказ — у области на берегу их зоны. */
export const landingReach = (seen: Game, me: PowerId, ships: readonly Ship[]): Reach =>
  provinces(seen, me, (to) => mission(me, ships.map((s) => s.id), 'landing', to), (p) => ships.some((s) => s.at !== undefined && coastTouches(seen.board, p, s.at)));

/** Закрытая клетка у открытой: край темноты. */
const atEdge = ({ cells }: Game['board'], hidden: ReadonlySet<number>, id: number): boolean => cells[id]!.neighbors.some((n) => !hidden.has(n));

/** В какие зоны моря корабли доплывут за ход: по клетке зоны, ближней к кораблям. Закрытую зону (Й7) показывает её клетка у открытого моря; зона, закрытая и вокруг, не названа. */
export function sailReach(seen: Game, me: PowerId, ships: readonly Ship[]): Reach {
  const { board } = seen;
  const hidden = hiddenCells(seen, me);
  const { cells, zoneOf } = seaZones(board);
  const zones = cells
    .flatMap((all) => nearest(seen, me, ships[0], all.filter((id) => !hidden.has(id) || atEdge(board, hidden, id))) ?? [])
    .filter((cell) => zoneOf.get(cell.id) !== ships[0]?.at);
  return reach(seen, zones.map((cell) => [sail(me, ships.map((s) => s.id), cell), cell] as const));
}

/** Клетка из списка, ближняя к кораблю на карте; список пуст — null. */
export function nearest({ board, state }: Game, me: PowerId, ship: Ship | undefined, ids: readonly number[]): Cell | null {
  const from = board.cells[ship?.at === undefined ? capitalOf(state.modules[POLITICS] as PoliticsState, me)! : seaCell(board, { at: ship.at, spot: ship.spot })]!;
  return ids.map((id) => board.cells[id]!).reduce<Cell | null>((best, cell) => (best && apart(board, best, from) <= apart(board, cell, from) ? best : cell), null);
}

/** Карта по кругу шириной `round` клеток (0 — плоская): из копий столбца `x` — ближайшая к `to`. */
export const around = (x: number, to: number, round: number): number => (round ? x + Math.round((to - x) / round) * round : x);

/** Расстояние на карте: нечётные ряды сдвинуты на полклетки, по кругу — короткой стороной. */
export function apart({ w, wrap }: Pick<Game['board'], 'w' | 'wrap'>, a: Point, b: Point): number {
  const [from, to] = [a, b].map(({ x, y }) => x + (y & 1) / 2) as [number, number];
  return Math.hypot(around(from, to, wrap ? w : 0) - to, a.y - b.y);
}

/** Подсветка цели целиком: вся область или вся зона моря, а не одна клетка. У закрытой зоны — только её край: он и так виден. */
export function whole(seen: Game, me: PowerId, points: readonly Point[]): Point[] {
  const { board } = seen;
  const hidden = hiddenCells(seen, me);
  const { zoneOf } = seaZones(board);
  const cells = points.map(({ x, y }) => cellAt(board, x, y)!);
  const [zones, provinces] = [new Set(cells.map((c) => zoneOf.get(c.id)).filter((z) => z !== undefined)), new Set(cells.filter((c) => !zoneOf.has(c.id)).map((c) => c.province))];
  return board.cells.filter((c) => cells.includes(c) || ((!hidden.has(c.id) || (zoneOf.has(c.id) && atEdge(board, hidden, c.id))) && (zoneOf.has(c.id) ? zones.has(zoneOf.get(c.id)!) : !!c.terrain && !c.terrain.water && provinces.has(c.province))));
}

/** Клетки по зонам моря, для контура каждой; суша не в счёт. */
export function byZone({ board }: Game, points: readonly Point[]): Point[][] {
  const zones = new Map<number, Point[]>();
  for (const point of points) {
    const zone = seaZones(board).zoneOf.get(cellAt(board, point.x, point.y)!.id);
    if (zone !== undefined) zones.set(zone, [...(zones.get(zone) ?? []), point]);
  }
  return [...zones.values()];
}
