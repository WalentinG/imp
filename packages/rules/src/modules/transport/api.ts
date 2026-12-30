// Что другие модули видят у transport: трюмы державы и связь клеток со столицей.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { CARRY, type Bundle } from '../../content/index.ts';
import { lotOf, type CiviliansState } from '../civilians/api.ts';
import { heldIn, holdsOf, type NavyState } from '../navy/api.ts';
import { capitalOf, cellsOf, type PoliticsState } from '../politics/api.ts';
import { roadLevel, type TechnologyState } from '../technology/api.ts';
import type { Settings } from '../../engine/index.ts';
import { ship, type Load } from './cargo.ts';
import { network } from './network.ts';

export type { Load } from './cargo.ts';

export const TRANSPORT = 'transport';

export interface TransportSettings {
  /** П13: сколько зерна за ход столица даёт своей державе сама, без клеток и трюмов. */
  readonly homeGrain?: number;
}

/** П13: зерно предместий столицы за ход; без настройки — 0. */
export const homeGrain = (settings: Settings): number => (settings.modules[TRANSPORT] as TransportSettings | undefined)?.homeGrain ?? 0;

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

/** Данные события transport/riches: богатства приехали и стали деньгами (Й34). */
export interface Riches {
  readonly power: PowerId;
  readonly goods: Bundle;
  readonly money: number;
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

/** Прогноз для экрана: что перевозка повезла бы державе, если бы ход начался сейчас, — тот же расчёт, что в фазе 0, с трюмами дома и нынешним делением (П5–П10).
 * `holds` — трюмы хода, если экран знает их точнее: без кораблей, которым велено выйти в море (Щ13). */
export function cargoForecast(
  board: Board,
  settings: Settings,
  politics: DeepReadonly<PoliticsState>,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  navy: DeepReadonly<NavyState>,
  transport: DeepReadonly<TransportState>,
  power: PowerId,
  holds: number = holdsOf(navy, power),
): Load {
  return ship(board, settings, politics, land, science, power, holds, (transport.split[power] as Bundle | null | undefined) ?? null);
}

/** П1–П5, П7, П12, Ж6, Ж7: связь клеток державы со столицей. Уровень дорог — у науки (У19). */
export function ways(
  board: Board,
  politics: DeepReadonly<PoliticsState>,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  power: PowerId,
): Map<CellId, Way> {
  const road = roadLevel(science, power);
  const hubs = [{ cell: capitalOf(politics, power), port: false }, ...land.ports.map((cell) => ({ cell, port: true }))];
  return network(board, land, new Set(cellsOf(board, politics, power)), hubs, () => road);
}

/** Й29: связь клеток малой страны или племени: `land` — с её городом, `water` — с её портом. Дорогу ведёт на уровне своей науки тот, кто купил клетку; без покупателя она простая. */
export function waysIn(
  board: Board,
  politics: DeepReadonly<PoliticsState>,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  country: string,
): Map<CellId, Way> {
  const hubs = [...board.towns.map(({ cell }) => ({ cell, port: false })), ...land.ports.map((cell) => ({ cell, port: true }))];
  const road = (cell: CellId): number => {
    const buyer = lotOf(land, cell);
    return buyer === null ? CARRY.road : roadLevel(science, buyer);
  };
  return network(board, land, new Set(cellsOf(board, politics, country)), hubs, road);
}

/** То же без портов: только уровни. */
export const links = (...args: Parameters<typeof ways>): Map<CellId, Link> => new Map([...ways(...args)].map(([id, { land, water }]) => [id, { land, water }]));

/** Порты державы: столица (П3) и построенные. */
export function portsOf(board: Board, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, power: PowerId): CellId[] {
  const own = new Set(cellsOf(board, politics, power));
  const capital = capitalOf(politics, power);
  return [capital, ...land.ports.filter((p) => p !== capital)].filter((p) => own.has(p));
}
