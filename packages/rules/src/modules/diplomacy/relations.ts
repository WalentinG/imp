// Как меняются отношения за ход: сделки (А7) и штраф за присоединённые области (А16). Считается в сводке по событиям хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { DEAL_RELATION, PROVINCE_PENALTY } from '../../content/index.ts';
import type { Annexed } from '../politics/api.ts';
import type { Deal } from '../trade/api.ts';
import { missionOf, type DiplomacyState } from './api.ts';

/** А7: сделки державы со страной; торги заводят одну сделку на товар и пару. Представительство — на начало хода. */
export function fromDeals(atStart: DeepReadonly<DiplomacyState>, events: readonly GameEvent[], power: PowerId, minor: string): number {
  if (!missionOf(atStart, power, minor)) return 0;
  const between = ({ seller, buyer }: Deal): boolean => (seller === power && buyer === minor) || (seller === minor && buyer === power);
  return DEAL_RELATION * events.filter((e) => e.type === 'trade/deal' && between(e.data as Deal)).length;
}

/** А16: сколько теряет держава у каждой оставшейся страны за области, присоединённые в этот ход. */
export const penalty = (events: readonly GameEvent[], power: PowerId): number =>
  events
    .filter((e) => e.type === 'politics/annexed')
    .map((e) => e.data as Annexed)
    .filter((d) => d.power === power)
    .reduce((sum, d) => sum + PROVINCE_PENALTY * d.provinces.length, 0);
