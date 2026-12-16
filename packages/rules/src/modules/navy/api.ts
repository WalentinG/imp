// Что другие модули видят у navy: корабли державы и сколько у неё трюмов.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { SHIPS, type Bundle, type ShipKind } from '../../content/index.ts';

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

/** Данные события navy/built: корабль построен и стоит дома (Щ4). */
export interface Built {
  readonly power: PowerId;
  readonly ship: string;
  readonly kind: ShipKind;
}

/** Данные события navy/refitted: корабль переделан и стал другого вида (Щ9). */
export interface Refitted {
  readonly power: PowerId;
  readonly ship: string;
  readonly from: ShipKind;
  readonly kind: ShipKind;
}

/** Данные события navy/fed: сколько еды съели корабли державы и сколько осталось голодными. */
export interface Fed {
  readonly power: PowerId;
  readonly eaten: Bundle;
  readonly hungry: number;
}

/** Данные события navy/lost: корабль погиб. */
export interface Lost {
  readonly power: PowerId;
  readonly ship: string;
  readonly reason: 'голод';
}

/** Щ6: сколько еды в этот ход уже съели корабли державы; полки едят остальное. Спрашивать после фазы `civilians` модуля `navy`. */
export function eatenBy(events: readonly GameEvent[], power: PowerId): Bundle {
  const fed = events.find((e) => e.type === 'navy/fed' && (e.data as Fed).power === power);
  return fed ? (fed.data as Fed).eaten : {};
}

/** Щ3: сколько крестьян в этот ход уже попросили корабли; полки берут остальных. Спрашивать после фазы 0 модуля `navy`. */
export const crewAsked = (events: readonly GameEvent[], power: PowerId): number =>
  events.filter((e) => e.type === 'industry/draft').map((e) => e.data as { claim: string; power: PowerId }).filter((d) => d.power === power && d.claim.startsWith(`${NAVY}:`)).length;

/** Щ12: трюмы державы — сумма трюмов кораблей, которые дома. */
export const holdsOf = (state: DeepReadonly<NavyState>, power: PowerId): number =>
  state.ships.filter((ship) => ship.owner === power).reduce((sum, ship) => sum + SHIPS[ship.kind].holds, 0);

/** Щ12: трюмы державы на этот ход; спрашивать после фазы 0. */
export function heldIn(events: readonly GameEvent[], power: PowerId): number {
  const held = events.find((e) => e.type === 'navy/holds' && (e.data as Holds).power === power);
  if (!held) throw new Error(`navy: трюмы ${power} в этом ходу ещё не посчитаны`);
  return (held.data as Holds).holds;
}
