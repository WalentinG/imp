// Что другие модули видят у transport: трюмы державы и связь клеток со столицей.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { CARRY, type Bundle } from '../../content/index.ts';
import type { CiviliansState } from '../civilians/api.ts';
import { heldIn } from '../navy/api.ts';
import { capitalOf, cellsOf, type PoliticsState } from '../politics/api.ts';
import { roadLevel, type TechnologyState } from '../technology/api.ts';

export const TRANSPORT = 'transport';

export interface TransportState {
  /** П9: как игрок делит трюмы между товарами; null — делит движок поровну. */
  split: Record<PowerId, Bundle | null>;
  /** П10: сколько трюмов заняла перевозка в прошлом ходу; для торговли они не годятся. */
  used: Record<PowerId, number>;
}

/** Уровень перевозки клетки по суше и по воде (П5). 0 — пути нет. */
export interface Link {
  land: number;
  water: number;
}

/** Связь клетки и порт, через который идёт её груз по воде; null — воды у неё нет. */
export interface Way extends Link {
  port: CellId | null;
}

/** Груз одного порта, который трюмы везут в столицу в этот ход. */
export interface PortCargo {
  readonly port: CellId;
  readonly goods: Bundle;
}

/** Данные события transport/shipped: что и как привезли державе за ход. */
export interface Shipment {
  readonly power: PowerId;
  readonly byLand: Bundle;
  /** В `transport/shipped` — без пойманного врагом: оно в `navy/caught`. */
  readonly byWater: Bundle;
  /** Выработано, но не вывезено: нет пути, мал уровень перевозки или не хватило трюмов (П6). */
  readonly lost: Bundle;
  readonly holdsUsed: number;
}

/** Данные события transport/booked (фаза 0): сколько трюмов займёт перевозка этого хода и что она повезёт. */
export interface Booking {
  readonly power: PowerId;
  readonly holds: number;
  /** Поступление отгрузит ровно это: земля, присоединённая посреди хода, возит со следующего (А15). */
  readonly shipment: Shipment;
  /** Тот же груз `shipment.byWater`, разложенный по портам отправления, в порядке постройки портов. */
  readonly ports: readonly PortCargo[];
}

const bookingOf = (events: readonly GameEvent[], power: PowerId): Booking | undefined =>
  events.map((e) => (e.type === 'transport/booked' ? (e.data as Booking) : null)).find((b) => b?.power === power) ?? undefined;

/** Щ34: груз державы по воде в этот ход, по портам отправления. Спрашивать после фазы 0. */
export const cargoOf = (events: readonly GameEvent[], power: PowerId): readonly PortCargo[] => bookingOf(events, power)?.ports ?? [];

/** Ф1: трюмы державы, которые перевозка этого хода не займёт. Спрашивать после фазы 0. */
export function freeHolds(events: readonly GameEvent[], power: PowerId): number {
  const booked = bookingOf(events, power);
  if (!booked) throw new Error(`transport: трюмы ${power} в этом ходу ещё не посчитаны`);
  return heldIn(events, power) - booked.holds;
}

/**
 * П1–П5, П7, П12, Ж6, Ж7: связь клеток державы со столицей. Дороги считаются только
 * по своей земле, поэтому захват области на пути рвёт связь сам. Уровень дорог — у науки (У19).
 * Груз клетки по воде возит порт с лучшим уровнем, при равенстве — построенный раньше.
 */
export function ways(
  board: Board,
  politics: DeepReadonly<PoliticsState>,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  power: PowerId,
): Map<CellId, Way> {
  const own = new Set(cellsOf(board, politics, power));
  const result = new Map<CellId, Way>([...own].map((id) => [id, { land: 0, water: 0, port: null }]));
  const around = (id: CellId): CellId[] => [id, ...board.cells[id]!.neighbors].filter((n) => own.has(n));
  /** `port` — порт, который возит; null — по суше. */
  const raise = (cells: Iterable<CellId>, port: CellId | null, level: number): void => {
    for (const id of cells)
      for (const n of around(id)) {
        const way = result.get(n)!;
        if (port === null) way.land = Math.max(way.land, level);
        else if (level > way.water) [way.water, way.port] = [level, port];
      }
  };

  const next = new Map<CellId, CellId[]>();
  for (const road of land.roads) {
    const a = road[0]!;
    const b = road[1]!;
    if (own.has(a) && own.has(b)) {
      next.set(a, [...(next.get(a) ?? []), b]);
      next.set(b, [...(next.get(b) ?? []), a]);
    }
  }
  /** Клетки дороги, которая без разрывов доходит до `start`. */
  const roadFrom = (start: CellId): CellId[] => {
    const seen = new Set<CellId>();
    const queue = [start];
    for (let id = queue.pop(); id !== undefined; id = queue.pop())
      for (const n of next.get(id) ?? [])
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
    seen.delete(start);
    return [...seen];
  };

  const road = roadLevel(science, power);
  const railed = new Set(land.rails.filter(([a, b]) => own.has(a!) && own.has(b!)).flat());
  /** Дорога от `start` и рельсы на ней. Рельсы лежат только на дорогах, поэтому путь ищется по дорогам. */
  const raiseRoad = (start: CellId, port: CellId | null): void => {
    const path = roadFrom(start);
    raise(path, port, road);
    raise(path.filter((id) => railed.has(id)), port, CARRY.rail);
  };
  const capital = capitalOf(politics, power);
  if (own.has(capital)) {
    raise([capital], null, CARRY.capital);
    raiseRoad(capital, null);
  }
  for (const port of land.ports)
    if (own.has(port)) {
      raise([port], port, CARRY.port);
      raiseRoad(port, port);
    }
  return result;
}

/** То же без портов: только уровни. */
export const links = (...args: Parameters<typeof ways>): Map<CellId, Link> => new Map([...ways(...args)].map(([id, { land, water }]) => [id, { land, water }]));

/** Порты державы: столица (П3) и построенные. */
export function portsOf(board: Board, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, power: PowerId): CellId[] {
  const own = new Set(cellsOf(board, politics, power));
  const capital = capitalOf(politics, power);
  return [capital, ...land.ports.filter((p) => p !== capital)].filter((p) => own.has(p));
}
