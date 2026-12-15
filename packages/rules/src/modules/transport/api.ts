// Что другие модули видят у transport: трюмы державы и связь клеток со столицей.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { CARRY, type Bundle } from '../../content/index.ts';
import type { CiviliansState } from '../civilians/api.ts';
import { capitalOf, cellsOf, type PoliticsState } from '../politics/api.ts';
import { roadLevel, type TechnologyState } from '../technology/api.ts';

export const TRANSPORT = 'transport';

export interface TransportState {
  /** П11: сколько трюмов у державы. */
  holds: Record<PowerId, number>;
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

/** Данные события transport/shipped: что и как привезли державе за ход. */
export interface Shipment {
  readonly power: PowerId;
  readonly byLand: Bundle;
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
}

/** Ф1: трюмы державы, которые перевозка этого хода не займёт. Спрашивать после фазы 0. */
export function freeHolds(state: DeepReadonly<TransportState>, events: readonly GameEvent[], power: PowerId): number {
  const booked = events.find((e) => e.type === 'transport/booked' && (e.data as Booking).power === power);
  if (!booked) throw new Error(`transport: трюмы ${power} в этом ходу ещё не посчитаны`);
  return state.holds[power]! - (booked.data as Booking).holds;
}

/**
 * П1–П5, П7, П12, Ж6, Ж7: связь клеток державы со столицей. Дороги считаются только
 * по своей земле, поэтому захват области на пути рвёт связь сам. Уровень дорог — у науки (У19).
 */
export function links(
  board: Board,
  politics: DeepReadonly<PoliticsState>,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  power: PowerId,
): Map<CellId, Link> {
  const own = new Set(cellsOf(board, politics, power));
  const result = new Map<CellId, Link>([...own].map((id) => [id, { land: 0, water: 0 }]));
  const around = (id: CellId): CellId[] => [id, ...board.cells[id]!.neighbors].filter((n) => own.has(n));
  const raise = (cells: Iterable<CellId>, way: keyof Link, level: number): void => {
    for (const id of cells) for (const n of around(id)) result.get(n)![way] = Math.max(result.get(n)![way], level);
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
  const raiseRoad = (start: CellId, way: keyof Link): void => {
    const path = roadFrom(start);
    raise(path, way, road);
    raise(path.filter((id) => railed.has(id)), way, CARRY.rail);
  };
  const capital = capitalOf(politics, power);
  if (own.has(capital)) {
    raise([capital], 'land', CARRY.capital);
    raiseRoad(capital, 'land');
  }
  for (const port of land.ports)
    if (own.has(port)) {
      raise([port], 'water', CARRY.port);
      raiseRoad(port, 'water');
    }
  return result;
}

/** Порты державы: столица (П3) и построенные. */
export function portsOf(board: Board, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, power: PowerId): CellId[] {
  const own = new Set(cellsOf(board, politics, power));
  const capital = capitalOf(politics, power);
  return [capital, ...land.ports.filter((p) => p !== capital)].filter((p) => own.has(p));
}
