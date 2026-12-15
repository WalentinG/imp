// Приказы полкам: переход `march` (Ш10) и атака `attack` (Ч1). Сами атаки считает campaign.ts.

import { OK, no, type DeepReadonly, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { borders, type ProvinceId } from '../../board/index.ts';
import { BROKEN } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, type PoliticsState } from '../politics/api.ts';
import { ARMY, type ArmyState, type Regiment } from './api.ts';

/** Полки, названные в приказе; строка — причина отказа. */
export function named({ power, regiments: names }: Order, ctx: ReadCtx): DeepReadonly<Regiment>[] | string {
  if (!Array.isArray(names) || !names.length) return 'нужен regiments: список имён полков';
  const own = ctx.read<ArmyState>(ARMY).regiments.filter((r) => r.owner === power);
  const going = names.flatMap((id) => own.find((r) => r.id === id) ?? []);
  if (going.length < names.length) return 'нет такого полка';
  return new Set(names).size < names.length ? 'полк повторяется' : going;
}

/** { order: 'march', regiments: ['portugal-pikemen-1'], to: 2 } — полки и номер области. */
export function checkMarch(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  if (typeof going === 'string') return no(going);
  const { power, to } = order;
  if (typeof to !== 'number' || ctx.read<PoliticsState>(POLITICS).owners[to] !== power) return no('область не своя');
  return going.some((r) => r.province === to) ? no('полк уже там') : OK;
}

/** { order: 'attack', regiments: ['portugal-bowmen-1'], to: 3 } */
export function checkAttack(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  if (typeof going === 'string') return no(going);
  if (going.some((r) => r.losses >= BROKEN)) return no('полк разбит');
  const { power } = order;
  const to = order.to as ProvinceId;
  if (typeof to !== 'number' || !ctx.board.provinces.has(to)) return no('нет такой области');
  const owner = ctx.read<PoliticsState>(POLITICS).owners[to];
  if (owner === power) return no('область своя');
  if (!going.every((r) => borders(ctx.board, r.province, to))) return no('область не граничит');
  if (owner === undefined) return OK; // Э9: ничья
  return atWar(ctx.read<DiplomacyState>(DIPLOMACY), power, owner) ? OK : no(`войны с ${owner} нет`);
}

/** Приказ полкам, который состоится. */
export interface Task {
  readonly order: Order;
  readonly power: PowerId;
  readonly names: readonly string[];
}

/** Переход или атака. */
export interface Move extends Task {
  readonly to: ProvinceId;
}

/** У полка один приказ за ход: приказ, где хоть один полк уже занят, отменяется целиком. */
export function assign(orders: readonly Order[]): { marches: Move[]; attacks: Move[]; upgrades: Task[]; dropped: Order[] } {
  const busy = new Set<string>();
  const marches: Move[] = [];
  const attacks: Move[] = [];
  const upgrades: Task[] = [];
  const dropped: Order[] = [];
  for (const order of orders.filter((o) => ['march', 'attack', 'upgrade'].includes(o.order))) {
    const names = order.regiments as readonly string[];
    if (names.some((id) => busy.has(id))) dropped.push(order);
    else {
      for (const id of names) busy.add(id);
      const task: Task = { order, power: order.power, names };
      if (order.order === 'upgrade') upgrades.push(task);
      else (order.order === 'march' ? marches : attacks).push({ ...task, to: order.to as ProvinceId });
    }
  }
  return { marches, attacks, upgrades, dropped };
}
