// Переделка кораблей: приказ `refit` (Щ9). Плата — в фазе 0, новый вид — в фазе `production`.

import { OK, no, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { SHIPS, SHIP_KINDS, isShip, type Bundle, type ShipKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, shipOpen, type TechnologyState } from '../technology/api.ts';
import { NAVY, type NavyState, type Ship } from './api.ts';

/** Цена переделки: цена нового вида за каждый корабль, крестьянина не нужно. */
export function refitCost(kind: ShipKind, count: number): Bundle {
  return Object.fromEntries(Object.entries(SHIPS[kind].cost).map(([good, n]) => [good, n * count]));
}

/** Щ9: тот же род и вид ниже в таблице. */
const lower = (from: ShipKind, to: ShipKind): boolean => SHIPS[from].class === SHIPS[to].class && SHIP_KINDS.indexOf(to) > SHIP_KINDS.indexOf(from);

/** { order: 'refit', ships: ['portugal-carrack-1'], kind: 'fluyte' }. «Корабль дома» проверит 8б, пока все дома. */
export function checkRefit(order: Order, ctx: ReadCtx): Verdict {
  const { power, kind, ships } = order;
  if (!isShip(kind)) return no('нет такого вида корабля');
  if (!Array.isArray(ships) || !ships.length) return no('нет кораблей');
  if (new Set(ships).size < ships.length) return no('корабль назван дважды');
  const own = ctx.read<NavyState>(NAVY).ships;
  for (const id of ships) {
    const ship = own.find((s) => s.id === id);
    if (!ship || ship.owner !== power) return no('нет такого корабля');
    if (!lower(ship.kind, kind)) return no('корабль нельзя переделать в этот вид');
  }
  if (!shipOpen(ctx.read<TechnologyState>(TECHNOLOGY), power, kind)) return no('нужна наука');
  return has(ctx.read<StockState>(STOCK), power, refitCost(kind, ships.length)) ? OK : no('не хватает материалов');
}

interface Refit {
  readonly order: Order;
  readonly kind: ShipKind;
  readonly ships: readonly string[];
  readonly claim: string;
  /** Один из кораблей уже в более раннем приказе: этот целиком отбрасывается, ничего не просим. */
  readonly clash: boolean;
}

/** Щ9: два приказа на один корабль — выигрывает первый, второй не платит и падает целиком. */
export function refits(orders: readonly Order[]): Refit[] {
  const seen = new Set<string>();
  return orders
    .filter((o) => o.order === 'refit')
    .map((order, i) => {
      const ships = order.ships as string[];
      const clash = ships.some((id) => seen.has(id));
      for (const id of ships) seen.add(id);
      return { order, kind: order.kind as ShipKind, ships, claim: `${NAVY}:refit:${i}`, clash };
    });
}

/** Новый вид вместо старого; имя, урон и очки остаются. */
export const refitted = (ship: DeepReadonly<Ship>, kind: ShipKind): Ship => ({ ...ship, kind });


