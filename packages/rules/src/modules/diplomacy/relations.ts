// Как меняются отношения за ход: сделки (А7). Считается в сводке по событиям хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { DEAL_RELATION } from '../../content/index.ts';
import type { Deal } from '../trade/api.ts';
import { missionOf, type DiplomacyState } from './api.ts';

/** А7: сделки державы со страной; торги заводят одну сделку на товар и пару. Представительство — на начало хода. */
export function fromDeals(atStart: DeepReadonly<DiplomacyState>, events: readonly GameEvent[], power: PowerId, minor: string): number {
  if (!missionOf(atStart, power, minor)) return 0;
  const between = ({ seller, buyer }: Deal): boolean => (seller === power && buyer === minor) || (seller === minor && buyer === power);
  return DEAL_RELATION * events.filter((e) => e.type === 'trade/deal' && between(e.data as Deal)).length;
}
