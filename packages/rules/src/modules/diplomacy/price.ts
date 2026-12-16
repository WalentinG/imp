// Цена объявления войны (Ы6, Ы7): кто как отнесётся к объявившему. Считается в сводке по отношениям на начало хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { FRIEND_RELATION, WAR_ENEMIES_BONUS, WAR_FRIENDS_PENALTY } from '../../content/index.ts';
import { pairKey, relationOf, standingOf, type DiplomacyState, type Pact } from './api.ts';

/** Сдвиги отношений: у пар держав — по `pairKey`, у державы с малыми странами — держава → страна. */
export interface WarPrice {
  readonly standing: Record<string, number>;
  readonly relations: Record<PowerId, Record<string, number>>;
}

type State = DeepReadonly<DiplomacyState>;

/** Ы6: друзья державы — её союзники и те, у кого с ней 50 и больше; друзья малой страны — державы с отношениями 50 и больше. */
export function friendsOf(state: State, victim: string, powers: readonly PowerId[]): string[] {
  const near = (value: number): boolean => value >= FRIEND_RELATION;
  if (!powers.includes(victim)) return powers.filter((p) => near(relationOf(state, p, victim)));
  const minors = Object.keys(state.relations[victim] ?? {});
  return [...powers.filter((p) => p !== victim && near(standingOf(state, victim, p))), ...minors.filter((m) => near(relationOf(state, victim, m)))];
}

/** Цена всех объявлений хода; `state` — на начало хода. */
export function warPrice(state: State, events: readonly GameEvent[], powers: readonly PowerId[]): WarPrice {
  const price: WarPrice = { standing: {}, relations: {} };
  for (const { type, data } of events) {
    if (type !== 'diplomacy/war') continue;
    const { power, to } = data as Pact;
    for (const friend of friendsOf(state, to, powers).filter((f) => f !== power)) {
      if (powers.includes(friend)) price.standing[pairKey(power, friend)] = (price.standing[pairKey(power, friend)] ?? 0) - WAR_FRIENDS_PENALTY;
      else (price.relations[power] ??= {})[friend] = ((price.relations[power] ??= {})[friend] ?? 0) - WAR_FRIENDS_PENALTY;
    }
    if (!powers.includes(to)) continue; // Ы7: у малой страны отношения ниже нуля не бывают
    for (const other of powers.filter((p) => p !== power && p !== to && standingOf(state, to, p) < 0))
      price.standing[pairKey(power, other)] = (price.standing[pairKey(power, other)] ?? 0) + WAR_ENEMIES_BONUS;
  }
  return price;
}
