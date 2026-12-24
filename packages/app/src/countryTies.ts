// Кто с кем воюет и в союзе, как страна относится к игроку и что между ними сейчас: списки, значки и краски карты. DOM здесь нет.
import type { PowerId } from '@imp/rules';
import { FRIEND_RELATION } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf, standingOf, type DiplomacyState } from '@imp/rules/modules/diplomacy';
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

export type Treaty = 'self' | 'war' | 'ally' | 'pact' | 'none';

/** Что между странами `a` и `b` по договорам — любыми, не только с игроком; война черновика уже считается войной. */
export function treatyOf(state: DiplomacyState, ties: readonly Tie[], a: string, b: string): Treaty {
  if (a === b) return 'self';
  if (tiedWith(ties, a, 'war').includes(b) || tiedWith(ties, a, 'plan').includes(b)) return 'war';
  if (tiedWith(ties, a, 'ally').includes(b)) return 'ally';
  return hasPact(state, a, b) || hasPact(state, b, a) ? 'pact' : 'none';
}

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
