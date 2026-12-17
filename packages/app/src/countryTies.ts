// Кто с кем воюет и в союзе: линии на карте «Стран», списки и значки. DOM здесь нет.
import type { PowerId } from '@imp/rules';
import { alliedWith, atWar, missionOf, type DiplomacyState } from '@imp/rules/modules/diplomacy';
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

/** Имя картинки у страны в списке: что между ней и игроком сейчас; ничего — `null`. Предложенный мир важнее войны. */
export function badgeOf(state: DiplomacyState, me: PowerId, id: string): 'peace' | 'war' | 'ally' | 'embassy' | 'consulate' | null {
  if (atWar(state, me, id)) return state.offers.some(([from, to]) => from === id && to === me) ? 'peace' : 'war';
  return alliedWith(state, me, id) ? 'ally' : missionOf(state, me, id);
}
