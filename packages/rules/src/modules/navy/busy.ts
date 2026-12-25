// У корабля один приказ за ход (раздел 9 свода «Флот»): из двух приказов `refit`, `sail`, `mission`, `scrap` на один корабль действует первый.

import type { Order } from '../../core/index.ts';

/** Приказы, которые занимают корабль. */
const BUSY: readonly string[] = ['refit', 'sail', 'mission', 'scrap'];

export interface Busy {
  readonly order: Order;
  readonly ships: readonly string[];
  /** Один из кораблей уже в более раннем приказе: этот целиком отбрасывается. */
  readonly clash: boolean;
}

/** Принятые приказы кораблям в порядке подачи с отметкой «занят раньше». */
export function busy(orders: readonly Order[]): Busy[] {
  const seen = new Set<string>();
  return orders
    .filter((o) => BUSY.includes(o.order))
    .map((order) => {
      const ships = order.ships as string[];
      const clash = ships.some((id) => seen.has(id));
      for (const id of ships) seen.add(id);
      return { order, ships, clash };
    });
}
