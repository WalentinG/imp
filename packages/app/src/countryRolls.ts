// «Страны»: флаги стран в свитках (на телефоне — лентой под картой) и нижние таблички: приказы хода и с кем страна воюет и дружит.
import { alliesOf } from '@imp/rules/modules/diplomacy';
import { friendsOf } from './countryFacts.ts';
import { aidPlanOf, type CountryOrder } from './countryOrders.ts';
import { signOf } from './countryDeeds.ts';
import { flag, sign, type Scene } from './countryParts.ts';
import { badgeOf, tiedWith } from './countryTies.ts';
import { el } from './dom.ts';
import { powerName } from './words.ts';
import { named } from './shellParts.ts';

/** Знак у флага и на карте: война черновика видна сразу. */
export const badge = ({ state, me, ties }: Scene, id: string): HTMLElement | null => {
  const name = tiedWith(ties, id, 'plan').includes(me) && id !== me ? 'war' : badgeOf(state, me, id);
  return name && sign(name);
};

/** Страна флагом с именем; открытая выделена. */
export function countryItem(scene: Scene, id: string, picked: string): HTMLElement {
  const b = el('button', { type: 'button', className: id === picked ? 'c-item on' : 'c-item', onclick: () => scene.go(id) }, el('span', {}, flag(scene, id), badge(scene, id)), powerName(id));
  if (id === picked) b.ariaCurrent = 'true';
  return b;
}

/** Флаг кнопкой: касание открывает страну. */
const small = (scene: Scene, id: string): HTMLElement => named(el('button', { type: 'button', className: 'sh-bare c-small', onclick: () => scene.go(id) }, flag(scene, id)), powerName(id));

/** Столько флагов влезает в половину таблички; остальные — числом. */
const FITS = 3;
function group(scene: Scene, name: 'war' | 'ally', words: string, none: string, ids: readonly string[]): HTMLElement {
  const more = ids.length - FITS;
  return el('div', { className: 'c-tie', title: `${words}: ${ids.map(powerName).join(', ') || none}` }, sign(name),
    ...(ids.length ? ids.slice(0, more > 0 ? FITS : ids.length).map((id) => small(scene, id)) : [el('span', { textContent: none })]), more > 0 && el('b', { textContent: `+${more}` }));
}

/** С кем страна воюет и в союзе; у малой страны и племени вместо союзов — друзья (Ы6). */
export function tiesTag(scene: Scene, id: string): HTMLElement[] {
  const { state, ties, seen } = scene;
  const war = group(scene, 'war', 'Воюет', 'ни с кем', [...tiedWith(ties, id, 'war'), ...tiedWith(ties, id, 'plan')]);
  return [war, seen.state.settings.powers.includes(id) ? group(scene, 'ally', 'Союзы', 'союза нет', alliesOf(state, id)) : group(scene, 'ally', 'Друзья', 'друзей нет', friendsOf(scene, id))];
}

/** Приказы хода о странах и помощь, что идёт каждый ход: картинка и флаг, касание открывает страну. */
export function ordersTag(scene: Scene): (HTMLElement | string)[] {
  const { draft, me, seen } = scene;
  const orders = [
    ...draft.filter((o) => o.power === me && (o.order in ORDERS)).map((o) => ({ name: signOf(o.order as CountryOrder), id: String(o.to ?? o.minor), words: ORDERS[o.order as CountryOrder] })),
    ...Object.entries(aidPlanOf(seen, draft, me)).filter(([, sum]) => sum > 0).map(([id, sum]) => ({ name: 'aid' as const, id, words: `помощь ${sum} за ход` })),
  ];
  const fits = orders.length > 5 ? 4 : 5;
  return [el('h3', {}, 'Приказ', el('br'), 'хода'),
    ...(orders.length ? orders.slice(0, fits).map(({ name, id, words }) => named(el('button', { type: 'button', className: 'sh-bare c-order', onclick: () => scene.go(id) }, sign(name), flag(scene, id)), `${powerName(id)}: ${words}`)) : ['пока ничего']),
    ...(orders.length > fits ? [el('b', { textContent: `+${orders.length - fits}` })] : [])];
}

const ORDERS: Readonly<Record<CountryOrder, string>> = {
  consulate: 'консульство', embassy: 'посольство', join: 'присоединить', pact: 'пакт', defend: 'заступиться', war: 'война',
  peace: 'мир', ally: 'союз', leave: 'выйти из союза', absorb: 'позвать в империю', yield: 'уйти в её империю',
};
