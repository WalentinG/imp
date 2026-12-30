// Плата за атаку (Ч29): деньги — в фазе 0, без них армия остаётся на месте. Оборона и переходы бесплатны.

import type { GameEvent, Order } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { claim, granted } from '../stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../technology/api.ts';
import { ARMY, attackCost, type ArmyState } from './api.ts';
import { assign, type Move } from './march.ts';

const claimId = ({ names }: Move): string => `${ARMY}:attack:${names[0]!}`;

/** Каждая атака оплачивается отдельно, в порядке приказов. */
export function payAttacks(orders: readonly Order[], ctx: ReadCtx): GameEvent[] {
  const { regiments } = ctx.read<ArmyState>(ARMY);
  return assign(orders).attacks.map((move) => claim(claimId(move), move.power, { money: attackCost(ctx.read<TechnologyState>(TECHNOLOGY), move.power, regiments.filter((r) => move.names.includes(r.id))) }));
}

/** Списал ли склад деньги на эту атаку. */
export const paid = (events: readonly GameEvent[], move: Move): boolean => granted(events, claimId(move));
