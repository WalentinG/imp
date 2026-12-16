// Пакты о ненападении (Ы8–Ы10): проверка приказа `pact` и пакты хода.

import { OK, no, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { UNITED } from '../politics/api.ts';
import { DIPLOMACY, hasPact, missionOf, type DiplomacyState, type Treaty } from './api.ts';
import { closed } from './checks.ts';

/** { order: 'pact', minor: 'alba' } */
export function checkPact(order: Order, ctx: ReadCtx): Verdict {
  const minor = order.minor as string;
  const shut = closed(ctx, order.power, minor);
  if (shut) return no(shut);
  const state = ctx.read<DiplomacyState>(DIPLOMACY);
  if (missionOf(state, order.power, minor) !== 'embassy') return no('нет посольства');
  return hasPact(state, order.power, minor) ? no('пакт уже есть') : OK;
}

/** Ы8: пакты этого хода; страна всегда согласна. `why` — почему приказ отпал, null — исполняется. Меняет `state`. */
export function settle(state: DiplomacyState, orders: readonly Order[], why: (order: Order) => string | null): GameEvent[] {
  const events: GameEvent[] = [];
  for (const order of orders) {
    const reason = why(order);
    if (reason) {
      events.push({ type: 'diplomacy/orderDropped', data: { order, reason } });
      continue;
    }
    const [power, minor] = [order.power, order.minor as string];
    state.pacts.push([power, minor]);
    events.push({ type: 'diplomacy/pact', data: { power, minor } satisfies Treaty });
  }
  return events;
}

/** Ы8: почему пакт этого хода отпадает: держава или страна присоединилась или стране в этот же ход объявили войну; null — исполняется. */
export const pactDropped = (left: readonly string[], wars: readonly Order[], united: readonly string[]) => (o: Order): string | null =>
  united.includes(o.power) ? UNITED : left.includes(o.minor as string) ? 'страна присоединилась в этот ход' : wars.some((w) => w.power === o.power && w.to === o.minor) ? 'война объявлена в этот ход' : null;
