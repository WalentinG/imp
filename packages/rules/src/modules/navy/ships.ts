// Корабли как записи: имена и стартовый флот (Щ1, Щ2).

import type { DeepReadonly } from '../../core/index.ts';
import type { ShipKind } from '../../content/index.ts';
import type { Ship } from './api.ts';

/** Номер больше всех живущих того же вида и владельца; имя решает приставка, а не вид: переделанный корабль зовётся по-старому. */
export function newShip(ships: readonly DeepReadonly<Ship>[], owner: string, kind: ShipKind): Ship {
  const prefix = `${owner}-${kind}-`;
  const taken = ships.filter((s) => s.id.startsWith(prefix)).map((s) => Number(s.id.slice(prefix.length)));
  return { id: `${prefix}${Math.max(0, ...taken) + 1}`, owner, kind, damage: 0, points: 0 };
}
