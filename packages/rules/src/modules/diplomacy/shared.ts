// Общее для фаз diplomacy: какие приказы действуют, какие страны ушли.

import type { GameEvent, Order } from '../../core/index.ts';
import type { Joined, Ties } from './api.ts';

export const GONE = 'страна присоединилась в этот ход';
export const dropped = (order: Order, reason: string): GameEvent => ({ type: 'diplomacy/orderDropped', data: { order, reason } });

/** Из двух одинаковых приказов державы об одной стране действует первый, из двух `aid` — тоже. */
export const isFirst = (order: Order, i: number, orders: readonly Order[]): boolean =>
  orders.findIndex((o) => o.power === order.power && o.order === order.order && (o.order === 'aid' || (o.minor === order.minor && o.to === order.to))) === i;

/** А12: принятое приглашение исполняется всегда, поэтому ушедшие страны известны уже в фазе 0. */
export const joins = (orders: readonly Order[]): Joined[] =>
  orders.filter((o, i) => o.order === 'join' && isFirst(o, i, orders)).map(({ power, minor }) => ({ power, minor: minor as string }));

/** Ю1: объявления войны этого хода; ушедшей стране войну уже не объявить. */
export const wars = (orders: readonly Order[], gone: readonly Joined[]): Order[] =>
  orders.filter((o, i) => o.order === 'war' && isFirst(o, i, orders) && !gone.some((j) => j.minor === o.to));

/** Записи без ушедших и павших стран; у павшей державы записей не остаётся. */
export const without = <T>(ties: Ties<T>, gone: readonly string[]): Ties<T> =>
  Object.fromEntries(Object.entries(ties).map(([power, tie]) => [power, Object.fromEntries(Object.entries(tie).filter(([minor]) => !gone.includes(minor) && !gone.includes(power)))]));
