// Морские зоны (Щ15–Щ17): их считает движок по карте, в сетке Grid v1 их нет.
// Зона у берега — связные клетки моря, которым ближе всего одна и та же область; открытое море делится на полосы.

import { distance, passable, type Board, type CellId, type ProvinceId } from './board.ts';

/** Номер зоны: от 1, по порядку наименьших номеров клеток. */
export type ZoneId = number;

export interface Zones {
  /** Клетки каждой зоны по возрастанию номера; зона n лежит в `cells[n - 1]`. */
  readonly cells: readonly (readonly CellId[])[];
  /** Зона клетки моря; клетки суши и моря без суши рядом в ней не стоят. */
  readonly zoneOf: ReadonlyMap<CellId, ZoneId>;
  /** Щ16: соседние зоны каждой зоны по возрастанию номера; зона n — `near[n - 1]`. */
  readonly near: readonly (readonly ZoneId[])[];
}

const sea = (board: Board, id: CellId): boolean => board.cells[id]!.terrain?.water === true;
const land = (board: Board, id: CellId): boolean => {
  const cell = board.cells[id]!;
  return cell.terrain !== null && !cell.terrain.water && cell.province !== 0;
};

/** Щ15: дальше стольких клеток от суши море открытое. */
const SHELF = 7;
/** Щ15: ширина и высота полосы открытого моря в клетках. */
const [WIDE, HIGH] = [3, 11];

/** Для каждой клетки карты: ближайшая клетка суши с областью, при равенстве расстояния — с меньшим номером (Щ15), и сколько до неё шагов. −1 — суши нет вовсе. */
function nearestLand(board: Board): { source: Int32Array; steps: Int32Array } {
  const source = new Int32Array(board.cells.length).fill(-1);
  const steps = new Int32Array(board.cells.length);
  const seen = new Uint8Array(board.cells.length);
  let layer: CellId[] = board.cells.filter((c) => land(board, c.id)).map((c) => c.id);
  for (const id of layer) {
    source[id] = id;
    seen[id] = 1;
  }
  for (let far = 1; layer.length; far++) {
    const next: CellId[] = [];
    for (const id of layer)
      for (const n of board.cells[id]!.neighbors) {
        if (seen[n] === 1) continue;
        if (source[n] === -1) next.push(n);
        source[n] = source[n] === -1 ? source[id]! : Math.min(source[n]!, source[id]!);
      }
    for (const id of next) {
      seen[id] = 1;
      steps[id] = far;
    }
    layer = next;
  }
  return { source, steps };
}

function build(board: Board): Zones {
  const { source, steps } = nearestLand(board);
  /** Чья клетка моря: номер области, а у открытого моря — полоса, числом меньше нуля. */
  const owner = (id: CellId): number => {
    if (steps[id]! <= SHELF) return board.cells[source[id]!]!.province;
    const { x, y } = board.cells[id]!;
    return -1 - Math.floor(y / HIGH) * board.w - Math.floor(x / WIDE);
  };
  const zoneOf = new Map<CellId, ZoneId>();
  const cells: CellId[][] = [];
  for (const start of board.cells) {
    if (!sea(board, start.id) || source[start.id] === -1 || zoneOf.has(start.id)) continue;
    const zone = cells.length + 1;
    const members: CellId[] = [];
    const stack = [start.id];
    zoneOf.set(start.id, zone);
    while (stack.length) {
      const id = stack.pop()!;
      members.push(id);
      for (const n of board.cells[id]!.neighbors)
        if (!zoneOf.has(n) && sea(board, n) && source[n] !== -1 && owner(n) === owner(start.id)) {
          zoneOf.set(n, zone);
          stack.push(n);
        }
    }
    cells.push(members.sort((a, b) => a - b));
  }
  const near = cells.map((members, i) => {
    const touching = new Set<ZoneId>();
    for (const id of members) for (const n of board.cells[id]!.neighbors) if (zoneOf.has(n) && zoneOf.get(n) !== i + 1) touching.add(zoneOf.get(n)!);
    return [...touching].sort((a, b) => a - b);
  });
  return Object.freeze({ cells: Object.freeze(cells.map((c) => Object.freeze(c))), zoneOf, near: Object.freeze(near.map((n) => Object.freeze(n))) });
}

const cache = new WeakMap<Board, Zones>();

/** Щ15, Щ16: все зоны карты; считаются один раз на карту. */
export function seaZones(board: Board): Zones {
  let zones = cache.get(board);
  if (!zones) cache.set(board, (zones = build(board)));
  return zones;
}

/** Первая клетка зоны: по ней зону показывают миру. */
export const zoneCell = (board: Board, zone: ZoneId): CellId => seaZones(board).cells[zone - 1]![0]!;

/** Щ17: порт выходит в зону ближайшей к нему клетки моря, речной тоже; при равенстве — клетка с меньшим номером. Моря рядом с сушей нет — null. */
export function portZone(board: Board, port: CellId): ZoneId | null {
  const { zoneOf } = seaZones(board);
  const seen = new Set<CellId>([port]);
  for (let layer: CellId[] = [port]; layer.length; ) {
    const found = layer.filter((id) => zoneOf.has(id));
    if (found.length) return zoneOf.get(Math.min(...found))!;
    const next: CellId[] = [];
    for (const id of layer) for (const n of board.cells[id]!.neighbors) if (!seen.has(n)) (seen.add(n), next.push(n));
    layer = next;
  }
  return null;
}

/** Сколько зон между двумя зонами по соседним (Щ16); null — не добраться. */
export function zoneSteps(board: Board, from: ZoneId, to: ZoneId): number | null {
  const { near } = seaZones(board);
  const steps = new Map<ZoneId, number>([[from, 0]]);
  for (let layer: ZoneId[] = [from]; layer.length; ) {
    if (steps.has(to)) return steps.get(to)!;
    const next: ZoneId[] = [];
    for (const zone of layer) for (const n of near[zone - 1]!) if (!steps.has(n)) (steps.set(n, steps.get(zone)! + 1), next.push(n));
    layer = next;
  }
  return steps.get(to) ?? null;
}

/** Щ53: где у берега стоит флот с высадкой: клетка зоны у суши области без гор, ближняя к её городу; сперва из тех, что `open`. Такой нет — null. */
export function landingCell(board: Board, province: ProvinceId, zone: ZoneId, open: (id: CellId) => boolean): CellId | null {
  const { zoneOf } = seaZones(board);
  const { cells = [], town = null } = board.provinces.get(province) ?? {};
  const shore = [...new Set(cells.filter((id) => passable(board.cells[id]!)).flatMap((id) => board.cells[id]!.neighbors.filter((n) => zoneOf.get(n) === zone && open(n))))];
  const from = board.cells[town ?? cells[0] ?? 0]!;
  return shore.sort((a, b) => distance(board, board.cells[a]!, from) - distance(board, board.cells[b]!, from) || a - b)[0] ?? null;
}

/** Берег области касается зоны: клетка суши области без гор (Ь47) соседствует с клеткой зоны. */
export const coastTouches = (board: Board, province: ProvinceId, zone: ZoneId): boolean =>
  (board.provinces.get(province)?.cells ?? []).some((id) => passable(board.cells[id]!) && board.cells[id]!.neighbors.some((n) => seaZones(board).zoneOf.get(n) === zone));
