// Переходы полков: приказ `march` (Ш10).

import { OK, no, type Order, type Verdict } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, type PoliticsState } from '../politics/api.ts';
import { ARMY, type ArmyState } from './api.ts';

/** { order: 'march', regiments: ['portugal-pikemen-1'], to: 2 } — полки и номер области. */
export function checkMarch(order: Order, ctx: ReadCtx): Verdict {
  const { power, regiments: names, to } = order;
  if (!Array.isArray(names) || !names.length) return no('нужен regiments: список имён полков');
  const own = ctx.read<ArmyState>(ARMY).regiments.filter((r) => r.owner === power);
  const going = names.map((id) => own.find((r) => r.id === id));
  if (going.includes(undefined)) return no('нет такого полка');
  if (new Set(names).size < names.length) return no('полк повторяется');
  if (typeof to !== 'number' || ctx.read<PoliticsState>(POLITICS).owners[to] !== power) return no('область не своя');
  return going.some((r) => r!.province === to) ? no('полк уже там') : OK;
}

/** У полка один приказ за ход: приказ, где хоть один полк уже занят, отменяется целиком. */
export function marches(orders: readonly Order[]): { going: { order: Order; names: readonly string[]; to: ProvinceId }[]; dropped: Order[] } {
  const busy = new Set<string>();
  const going: { order: Order; names: readonly string[]; to: ProvinceId }[] = [];
  const dropped: Order[] = [];
  for (const order of orders.filter((o) => o.order === 'march')) {
    const names = order.regiments as readonly string[];
    if (names.some((id) => busy.has(id))) dropped.push(order);
    else {
      for (const id of names) busy.add(id);
      going.push({ order, names, to: order.to as ProvinceId });
    }
  }
  return { going, dropped };
}
