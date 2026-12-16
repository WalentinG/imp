// Что другие модули видят у navy: корабли державы и сколько у неё трюмов.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { SHIPS, type ShipKind } from '../../content/index.ts';

export const NAVY = 'navy';

/** Щ1: корабль либо дома, в порту столицы, либо в морской зоне; пока море не считается, все дома. */
export interface Ship {
  /** `portugal-carrack-1`: имя не меняется, когда корабль переделан; вид — в поле `kind`. */
  readonly id: string;
  readonly owner: PowerId;
  readonly kind: ShipKind;
  /** Щ7: урон, от 0 до 99; на 100 корабля нет. */
  readonly damage: number;
  /** Щ10: очки за бои. */
  readonly points: number;
}

/** Корабли держав в порядке постройки. */
export interface NavyState {
  ships: Ship[];
}

/** Данные события navy/holds (фаза 0): сколько трюмов у державы в этот ход. */
export interface Holds {
  readonly power: PowerId;
  readonly holds: number;
}

/** Щ12: трюмы державы — сумма трюмов кораблей, которые дома. */
export const holdsOf = (state: DeepReadonly<NavyState>, power: PowerId): number =>
  state.ships.filter((ship) => ship.owner === power).reduce((sum, ship) => sum + SHIPS[ship.kind].holds, 0);

/** Щ12: трюмы державы на этот ход; спрашивать после фазы 0. */
export function heldIn(events: readonly GameEvent[], power: PowerId): number {
  const held = events.find((e) => e.type === 'navy/holds' && (e.data as Holds).power === power);
  if (!held) throw new Error(`navy: трюмы ${power} в этом ходу ещё не посчитаны`);
  return (held.data as Holds).holds;
}
