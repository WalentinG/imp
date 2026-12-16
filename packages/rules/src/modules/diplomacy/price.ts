// Цена объявления войны (Ы6, Ы7): кто как отнесётся к объявившему. Считается в сводке по отношениям на начало хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { BREACH_PENALTY, FRIEND_RELATION, WAR_ENEMIES_BONUS, WAR_FRIENDS_PENALTY } from '../../content/index.ts';
import { pairKey, relationOf, standingOf, type AllianceEnded, type Allied, type Breach, type DiplomacyState, type Pact } from './api.ts';

/** Сдвиги отношений: у пар держав — по `pairKey`, у державы с малыми странами — держава → страна. */
export interface WarPrice {
  readonly standing: Record<string, number>;
  readonly relations: Record<PowerId, Record<string, number>>;
}

type State = DeepReadonly<DiplomacyState>;

/** Союзы на начало хода: нынешние без заключённых в этот ход и с кончившимися в этот ход. */
export function alliancesAtStart(state: State, events: readonly GameEvent[]): string[] {
  const made = events.filter((e) => e.type === 'diplomacy/allied').map((e) => pairKey((e.data as Allied).a, (e.data as Allied).b));
  const ended = events.filter((e) => e.type === 'diplomacy/allianceEnded').map((e) => pairKey((e.data as AllianceEnded).power, (e.data as AllianceEnded).with));
  return [...new Set([...state.alliances.filter((key) => !made.includes(key)), ...ended])];
}

/** Ы6: друзья державы — её союзники (`alliances`, на начало хода) и те, у кого с ней 50 и больше; друзья малой страны — державы с отношениями 50 и больше. */
export function friendsOf(state: State, victim: string, powers: readonly PowerId[], alliances: readonly string[]): string[] {
  const near = (value: number): boolean => value >= FRIEND_RELATION;
  if (!powers.includes(victim)) return powers.filter((p) => near(relationOf(state, p, victim)));
  const minors = Object.keys(state.relations[victim] ?? {});
  const friends = powers.filter((p) => p !== victim && (alliances.includes(pairKey(victim, p)) || near(standingOf(state, victim, p))));
  return [...friends, ...minors.filter((m) => near(relationOf(state, victim, m)))];
}

/** Цена всех объявлений хода; `state` — на начало хода. */
export function warPrice(state: State, events: readonly GameEvent[], powers: readonly PowerId[]): WarPrice {
  const price: WarPrice = { standing: {}, relations: {} };
  const alliances = alliancesAtStart(state, events);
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
    for (const friend of friendsOf(state, to, powers, alliances).filter((f) => f !== power)) {
      if (powers.includes(friend)) add(pairKey(power, friend), -WAR_FRIENDS_PENALTY);
      else ((price.relations[power] ??= {})[friend] = (price.relations[power]?.[friend] ?? 0) - WAR_FRIENDS_PENALTY);
    }
    if (!powers.includes(to)) continue; // Ы7: у малой страны отношения ниже нуля не бывают
    for (const other of powers.filter((p) => p !== power && p !== to && standingOf(state, to, p) < 0))
      add(pairKey(power, other), WAR_ENEMIES_BONUS);
  }
  return price;
}
