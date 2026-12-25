// Роспуск полков: приказ `demob` (Ш15). Полк уходит в фазе `production`: бой этого хода он ещё держит, но уже не ест.

import { OK, no, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import type { Disbanded, Regiment } from './api.ts';
import { assign, named } from './march.ts';

/** { order: 'demob', regiments: ['portugal-pikemen-1'] } — без возврата материалов и крестьянина. */
export function checkDemob(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  return typeof going === 'string' ? no(going) : OK;
}

/** Погибший в бою этого хода уже ушёл сам: о нём сказал `army/died`. */
export function demob(regiments: readonly Regiment[], orders: readonly Order[]): { regiments: Regiment[]; events: GameEvent[] } {
  const gone = assign(orders).demobs.flatMap(({ power, names }) => regiments.filter((r) => r.owner === power && names.includes(r.id)));
  return { regiments: regiments.filter((r) => !gone.includes(r)), events: gone.map((r) => ({ type: 'army/disbanded', data: { power: r.owner, regiment: r.id } satisfies Disbanded })) };
}
