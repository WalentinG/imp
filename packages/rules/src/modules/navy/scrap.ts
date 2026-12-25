// Роспуск кораблей: приказ `scrap` (Щ52), дома и в море. Корабль уходит в фазе `production`: этот ход он ещё возит и воюет, но уже не ест.

import { OK, no, type DeepReadonly, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { NAVY, type Disbanded, type NavyState, type Ship } from './api.ts';
import { busy } from './busy.ts';

/** { order: 'scrap', ships: ['portugal-carrack-1'] } — без возврата материалов и крестьянина. */
export function checkScrap({ power, ships }: Order, ctx: ReadCtx): Verdict {
  if (!Array.isArray(ships) || !ships.length) return no('нет кораблей');
  if (new Set(ships).size < ships.length) return no('корабль назван дважды');
  const own = ctx.read<NavyState>(NAVY).ships.filter((s) => s.owner === power);
  return ships.every((id) => own.some((s) => s.id === id)) ? OK : no('нет такого корабля');
}

/** Потопленный в этот ход уже ушёл сам: о нём сказал `navy/lost`. */
export function scrap(ships: readonly DeepReadonly<Ship>[], orders: readonly Order[]): { ships: Ship[]; events: GameEvent[] } {
  const gone = busy(orders).filter((b) => b.order.order === 'scrap' && !b.clash).flatMap(({ order, ships: ids }) => ships.filter((s) => s.owner === order.power && ids.includes(s.id)));
  return { ships: ships.filter((s) => !gone.includes(s)) as Ship[], events: gone.map((s) => ({ type: 'navy/disbanded', data: { power: s.owner, ship: s.id } satisfies Disbanded })) };
}
