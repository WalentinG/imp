// Цена объявления войны (Ы6, Ы7): кто как отнесётся к объявившему. Считается в сводке по отношениям на начало хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { BREACH_PENALTY, FRIEND_RELATION, WAR_ENEMIES_BONUS, WAR_FRIENDS_PENALTY } from '../../content/index.ts';
import { pairKey, relationOf, standingOf, type Breach, type DiplomacyState, type Pact } from './api.ts';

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
  const add = (key: string, by: number): void => void (price.standing[key] = (price.standing[key] ?? 0) + by);
  for (const { type, data } of events) {
    if (type === 'diplomacy/breach') {
      // Ы11: со всеми, с державами и с малыми странами.
      const { power } = data as Breach;
      for (const other of powers.filter((p) => p !== power)) add(pairKey(power, other), -BREACH_PENALTY);
      for (const minor of Object.keys(state.relations[power] ?? {})) ((price.relations[power] ??= {})[minor] = (price.relations[power]?.[minor] ?? 0) - BREACH_PENALTY);
    }
    if (type !== 'diplomacy/war') continue;
    const { power, to } = data as Pact;
    for (const friend of friendsOf(state, to, powers).filter((f) => f !== power)) {
      if (powers.includes(friend)) add(pairKey(power, friend), -WAR_FRIENDS_PENALTY);
      else ((price.relations[power] ??= {})[friend] = (price.relations[power]?.[friend] ?? 0) - WAR_FRIENDS_PENALTY);
    }
    if (!powers.includes(to)) continue; // Ы7: у малой страны отношения ниже нуля не бывают
    for (const other of powers.filter((p) => p !== power && p !== to && standingOf(state, to, p) < 0))
      add(pairKey(power, other), WAR_ENEMIES_BONUS);
  }
  return price;
}
