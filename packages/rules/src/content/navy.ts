// Корабли. Источник: «Свод правил — флот», раздел 2: свойства [М], цены [Н], кроме линейного корабля [И].

import type { Bundle } from './goods.ts';

/** Щ9: роды кораблей; переделывают только внутри рода. */
export type ShipClass = 'merchant' | 'fast' | 'battle';

export interface ShipSpec {
  readonly class: ShipClass;
  readonly fire: number;
  readonly range: number;
  /** Вероятность получить урон, а не броня: чем меньше, тем крепче. */
  readonly vulnerability: number;
  readonly hull: number;
  /** Щ12: сколько единиц груза за ход. */
  readonly holds: number;
  readonly speed: number;
  /** Щ3: материалы за корабль; к ним — один крестьянин. */
  readonly cost: Bundle;
}

/** Таблица кораблей раздела 2. Виды одного рода стоят от старого к новому (Щ9); какая наука открывает вид, записано в её строке. */
export const SHIPS = Object.freeze({
  carrack: { class: 'merchant', fire: 2, range: 4, vulnerability: 95, hull: 25, holds: 3, speed: 3, cost: { lumber: 5, castIron: 1, cloth: 2 } },
  fluyte: { class: 'merchant', fire: 3, range: 4, vulnerability: 95, hull: 35, holds: 4, speed: 2, cost: { lumber: 7, castIron: 2, cloth: 2 } },
  trader: { class: 'merchant', fire: 3, range: 4, vulnerability: 90, hull: 30, holds: 4, speed: 4, cost: { lumber: 6, castIron: 2, cloth: 3 } },
  indiaman: { class: 'merchant', fire: 4, range: 5, vulnerability: 90, hull: 55, holds: 8, speed: 3, cost: { lumber: 12, castIron: 3, cloth: 4 } },
  clipper: { class: 'merchant', fire: 2, range: 5, vulnerability: 90, hull: 35, holds: 6, speed: 7, cost: { lumber: 8, castIron: 1, cloth: 5 } },
  steamship: { class: 'merchant', fire: 3, range: 6, vulnerability: 90, hull: 60, holds: 10, speed: 6, cost: { lumber: 13, steel: 2, coal: 3 } },
  sloop: { class: 'fast', fire: 4, range: 4, vulnerability: 95, hull: 25, holds: 1, speed: 4, cost: { lumber: 5, bronze: 3, cloth: 2 } },
  frigate: { class: 'fast', fire: 6, range: 5, vulnerability: 90, hull: 35, holds: 2, speed: 5, cost: { lumber: 8, bronze: 4, cloth: 3 } },
  raider: { class: 'fast', fire: 6, range: 7, vulnerability: 80, hull: 35, holds: 0, speed: 6, cost: { lumber: 8, steel: 8, coal: 4 } },
  galleon: { class: 'battle', fire: 7, range: 4, vulnerability: 85, hull: 50, holds: 6, speed: 2, cost: { lumber: 11, bronze: 5, cloth: 3 } },
  shipOfTheLine: { class: 'battle', fire: 12, range: 6, vulnerability: 80, hull: 65, holds: 4, speed: 3, cost: { lumber: 14, bronze: 8, cloth: 4 } },
  ironclad: { class: 'battle', fire: 12, range: 7, vulnerability: 45, hull: 60, holds: 1, speed: 6, cost: { lumber: 6, steel: 20, coal: 6 } },
} as const satisfies Readonly<Record<string, ShipSpec>>);
export type ShipKind = keyof typeof SHIPS;
export const SHIP_KINDS = Object.freeze(Object.keys(SHIPS)) as readonly ShipKind[];
export const isShip = (name: unknown): name is ShipKind => typeof name === 'string' && Object.hasOwn(SHIPS, name);

/** Щ2: корабли державы на старте, по умолчанию две каракки — те же 6 трюмов [Н]. */
export const START_SHIPS: readonly ShipKind[] = Object.freeze(['carrack', 'carrack'] as const);

/** Щ7: урон корабля за ход без еды; на 100 корабля нет [Н]. */
export const SHIP_HUNGER = 25;
/** Щ8: сколько урона чинит за ход сытый корабль [Н]. */
export const SHIP_REPAIR = 10;

/** Щ21: четыре задания флота. */
export const MISSION_KINDS = Object.freeze(['anchor', 'patrol', 'blockade', 'landing'] as const);
export type MissionKind = (typeof MISSION_KINDS)[number];

/** Щ24: смелость флота; обычный идёт в бой, если мощь не меньше чужой, смелый — если не меньше половины, осторожный — если не меньше двойной [Н]. */
export const COURAGES = Object.freeze(['careful', 'normal', 'bold'] as const);
export type Courage = (typeof COURAGES)[number];

/** Щ27: дистанции раундов боя — 7, 6 и 5 по одному разу, потом столько раундов на 4 [Н]. */
export const FAR_RANGES = Object.freeze([7, 6, 5] as const);
export const CLOSE_RANGE = 4;
export const CLOSE_ROUNDS = 8;
/** Щ28: дальние дистанции длятся столько раундов у флота, который и быстрее, и достаёт дальше [Н]. */
export const FAR_ROUNDS_LEAD = 2;

/** Щ25: шанс быстрого флота уйти от погони, проценты: половина, +10 за каждую лишнюю клетку хода, −10 за каждый лишний раз, во сколько враг мощнее [Н]. */
export const ESCAPE = Object.freeze({ base: 50, step: 10, least: 10, most: 80 });
/** Щ25, Щ40: сколько залпов враг успевает дать: вдогонку ушедшему; по судам порта, когда ловит их груз блокадой и дозором [Н]. */
export const VOLLEYS = Object.freeze({ chase: 1, blockade: 2, patrol: 1 });

/** Щ36: улов дозора в процентах улова блокады [Н]. */
export const PATROL_CATCH = 50;
