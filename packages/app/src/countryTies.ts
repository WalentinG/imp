// Кто с кем воюет и в союзе, как страна относится к игроку и что между ними сейчас: списки, значки и краски карты. DOM здесь нет.
import type { PowerId } from '@imp/rules';
import { FRIEND_RELATION } from '@imp/rules/content';
import { alliedWith, atWar, missionOf, relationOf, standingOf, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import type { Draft } from './draft.ts';

export interface Tie {
  readonly a: string;
  readonly b: string;
  /** `plan` — война, которую игрок объявит в конце хода. */
  readonly kind: 'war' | 'ally' | 'plan';
}

/** Войны, союзы и войны из черновика; пара стоит один раз. */
export function tiesOf(state: DiplomacyState, draft: Draft, me: PowerId): Tie[] {
  return [
    ...state.alliances.map((key) => key.split('|') as [string, string]).map(([a, b]): Tie => ({ a, b, kind: 'ally' })),
    ...state.wars.filter(([a, b], i, all) => all.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a)) === i).map(([a, b]): Tie => ({ a, b, kind: 'war' })),
    ...draft.filter((o) => o.power === me && o.order === 'war').map((o): Tie => ({ a: me, b: String(o.to), kind: 'plan' })),
  ];
}

/** Страны, связанные с этой. */
export const tiedWith = (ties: readonly Tie[], id: string, kind: Tie['kind']): string[] =>
  ties.filter((t) => t.kind === kind && (t.a === id || t.b === id)).map((t) => (t.a === id ? t.b : t.a));

/** Войны и пакты только тех, кого игрок знает: договор державы с неоткрытым племенем выдал бы его. */
export function amongKnown(state: DiplomacyState, known: readonly string[]): DiplomacyState {
  const both = (pair: readonly string[]): boolean => pair.every((id) => known.includes(id));
  return { ...state, wars: state.wars.filter(both), pacts: state.pacts.filter(both) };
}

/** С кем у страны `id` война (с войной черновика), союз или пакт — любые, не только с игроком. */
export const linkedWith = (state: DiplomacyState, ties: readonly Tie[], id: string, kind: 'war' | 'ally' | 'pact'): string[] =>
  kind === 'pact' ? state.pacts.filter((pair) => pair.includes(id)).map(([a, b]) => (a === id ? b : a))
    : kind === 'ally' ? tiedWith(ties, id, 'ally') : [...new Set([...tiedWith(ties, id, 'war'), ...tiedWith(ties, id, 'plan')])];

/** Имя картинки у страны в списке: что между ней и игроком сейчас; ничего — `null`. Предложенный мир важнее войны. */
export function badgeOf(state: DiplomacyState, me: PowerId, id: string): 'peace' | 'war' | 'ally' | 'embassy' | 'consulate' | null {
  if (atWar(state, me, id)) return state.offers.some(([from, to]) => from === id && to === me) ? 'peace' : 'war';
  return alliedWith(state, me, id) ? 'ally' : missionOf(state, me, id);
}

export type Attitude = 'me' | 'ally' | 'friend' | 'even' | 'cold' | 'war';

/** Отношение страны к игроку шестью ступенями: свой, союз, тепло, ровно, холодно, война. Друг среди малых стран — с `FRIEND_RELATION` (Ы6), среди держав — выше нуля. */
export function attitudeOf(state: DiplomacyState, me: PowerId, id: string, power: boolean): Attitude {
  if (id === me) return 'me';
  if (atWar(state, me, id)) return 'war';
  if (alliedWith(state, me, id)) return 'ally';
  const n = power ? standingOf(state, me, id) : relationOf(state, me, id);
  return n < 0 ? 'cold' : (power ? n > 0 : n >= FRIEND_RELATION) ? 'friend' : 'even';
}

/** Отношение любых двух стран теми же ступенями. Счёт отношений есть только там, где хоть одна — держава; малым между собой — ровно. */
export function feelingOf(state: DiplomacyState, ties: readonly Tie[], powers: readonly string[], a: string, b: string): Attitude {
  if (a !== b && linkedWith(state, ties, a, 'war').includes(b)) return 'war';
  return powers.includes(a) ? attitudeOf(state, a, b, powers.includes(b)) : attitudeOf(state, b, a, false);
}
