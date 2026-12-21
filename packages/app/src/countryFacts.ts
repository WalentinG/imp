// «Страны»: что игрок знает о стране — войска, войны, союзы и друзья, торговля с ним. Только из партии глазами игрока (`seenBy`).
import type { GameEvent } from '@imp/rules';
import { FRIEND_RELATION } from '@imp/rules/content';
import { ARMY, isBroken, type ArmyState } from '@imp/rules/modules/army';
import { alliesOf, relationOf } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import type { Deal } from '@imp/rules/modules/trade';
import { flag, type Scene } from './countryParts.ts';
import { tiedWith } from './countryTies.ts';
import { el } from './dom.ts';
import { powerName } from './words.ts';

/** «1 полк», «3 полка», «5 полков». */
export function many(n: number, [one, few, lots]: readonly [string, string, string]): string {
  const [ten, hundred] = [n % 10, n % 100];
  return `${n} ${ten === 1 && hundred !== 11 ? one : ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14) ? few : lots}`;
}

/** Сколько полков и кораблей страны видно игроку: чужие — только на открытой земле и в видимом море. */
export function forcesSeen({ seen }: Pick<Scene, 'seen'>, id: string): { regiments: number; ships: number } {
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const { ships } = seen.state.modules[NAVY] as NavyState;
  return { regiments: regiments.filter((r) => r.owner === id && !isBroken(r)).length, ships: ships.filter((s) => s.owner === id).length };
}

/** Сделки прошлого хода между страной и игроком: сколько штук мы купили у неё и продали ей. */
export function tradeWith(events: readonly GameEvent[], me: string, id: string): { bought: number; sold: number } {
  const deals = events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);
  const count = (seller: string, buyer: string): number => deals.filter((d) => d.seller === seller && d.buyer === buyer).reduce((sum, d) => sum + d.count, 0);
  return { bought: count(id, me), sold: count(me, id) };
}

/** Друзья малой страны (Ы6): державы, у кого с ней отношения не ниже `FRIEND_RELATION`. */
export const friendsOf = ({ seen, state }: Pick<Scene, 'seen' | 'state'>, id: string): string[] =>
  seen.state.settings.powers.filter((p) => relationOf(state, p, id) >= FRIEND_RELATION);

/** Страны флагами; касание открывает страну. Пусто — `none`. */
function names(scene: Scene, ids: readonly string[], none: string): HTMLElement {
  if (!ids.length) return el('b', { textContent: none });
  return el('span', { className: 'folk' }, ...ids.map((id) => el('button', { type: 'button', onclick: () => scene.go(id) }, flag(scene, id), el('b', { textContent: powerName(id) }))));
}

const fact = (label: string, value: HTMLElement | string): HTMLElement =>
  el('div', {}, el('span', { textContent: label }), typeof value === 'string' ? el('b', { textContent: value }) : value);

/** Сводка о стране. `power` — держава: у неё союзы, у малой страны — друзья и пакты. */
export function facts(scene: Scene, id: string, kind: 'me' | 'power' | 'minor' | 'tribe'): HTMLElement {
  const { me, state, ties } = scene;
  const { regiments, ships } = forcesSeen(scene, id);
  const army = [regiments && many(regiments, ['полк', 'полка', 'полков']), ships && many(ships, ['корабль', 'корабля', 'кораблей'])].filter(Boolean).join(' · ');
  const trade = tradeWith(scene.events ?? [], me, id);
  const deals = [trade.bought && `купили ${trade.bought}`, trade.sold && `продали ${trade.sold}`].filter(Boolean).join(' · ');
  const pacts = state.pacts.filter(([, m]) => m === id).map(([p]) => p);
  return el('div', { className: 'facts' },
    fact(kind === 'me' ? 'Войска' : 'Войска (видно)', army || (kind === 'me' ? 'нет' : 'не видно')),
    kind !== 'tribe' && fact('Воюет', names(scene, [...tiedWith(ties, id, 'war'), ...tiedWith(ties, id, 'plan')], 'ни с кем')),
    kind === 'me' || kind === 'power' ? fact('Союзы', names(scene, alliesOf(state, id), 'нет')) : fact(`Друзья (от ${FRIEND_RELATION})`, names(scene, friendsOf(scene, id), 'нет')),
    kind === 'minor' && pacts.length > 0 && fact('Пакт с', names(scene, pacts, '')),
    kind !== 'me' && fact('Торговля с нами, ход', deals || 'нет'),
  );
}
