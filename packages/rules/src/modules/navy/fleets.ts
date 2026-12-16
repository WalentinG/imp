// Флоты в зоне: корабли одной державы с одним заданием (Щ1), мощь и смелость (Щ24). Отдельно флот не хранится.

import { SHIPS, SHIP_KINDS, type Courage } from '../../content/index.ts';
import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { ZoneId } from '../../board/index.ts';
import type { Mission, Ship } from './api.ts';

export interface Fleet {
  /** Хозяин и задание: по ним флот узнают, пока в нём меняется состав. */
  readonly key: string;
  readonly owner: PowerId;
  readonly mission: Mission;
  readonly ships: readonly DeepReadonly<Ship>[];
}

const keyOf = (s: DeepReadonly<Ship>): string => `${s.owner}|${s.mission!.kind}|${s.mission!.courage}|${s.mission!.port ?? ''}|${s.mission!.to ?? ''}`;

/** Флоты зоны в порядке появления первого корабля. */
export function fleetsIn(ships: readonly DeepReadonly<Ship>[], zone: ZoneId): Fleet[] {
  const fleets = new Map<string, DeepReadonly<Ship>[]>();
  for (const ship of ships) if (ship.at === zone) fleets.set(keyOf(ship), [...(fleets.get(keyOf(ship)) ?? []), ship]);
  return [...fleets].map(([key, list]) => ({ key, owner: list[0]!.owner, mission: list[0]!.mission as Mission, ships: list }));
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** Общее кратное уязвимостей: мощь считается целыми числами, без округления. */
const SCALE = SHIP_KINDS.map((k) => SHIPS[k].vulnerability).reduce((lcm, v) => (lcm / gcd(lcm, v)) * v, 1);

/** Щ24: мощь флота — сумма огня × сумма (корпус × целость / уязвимость), в целых числах. */
export function might(ships: readonly Pick<Ship, 'kind' | 'damage'>[]): number {
  const fire = ships.reduce((sum, s) => sum + SHIPS[s.kind].fire, 0);
  return fire * ships.reduce((sum, s) => sum + SHIPS[s.kind].hull * (100 - s.damage) * (SCALE / SHIPS[s.kind].vulnerability), 0);
}

/** Щ24: хочет ли флот боя: обычный — если его мощь не меньше чужой, смелый — если не меньше половины, осторожный — если не меньше двойной. */
export const wantsBattle = (courage: Courage, mine: number, theirs: number): boolean =>
  courage === 'bold' ? 2 * mine >= theirs : courage === 'careful' ? mine >= 2 * theirs : mine >= theirs;
