// «Страны»: верхняя табличка четырёх режимов над картой — сведения, отношения, договоры, подкуп. Страну выбирают касанием карты. «Власть» — powerPage.ts.
import { JOIN_RELATION } from '@imp/rules/content';
import { relationOf } from '@imp/rules/modules/diplomacy';
import { aidDeed } from './countryAid.ts';
import { deeds, type Asking } from './countryDeeds.ts';
import { armyWords, tradeWords } from './countryFacts.ts';
import { GIFT_STEPS, aidPlanOf, checkAid } from './countryOrders.ts';
import { countryHead, countryScale } from './countryPanel.ts';
import { flag, sign, type Scene, type Sign } from './countryParts.ts';
import { linkedWith } from './countryTies.ts';
import { el } from './dom.ts';
import { plain } from './orderWords.ts';
import { named } from './shellParts.ts';
import type { Realms } from './tribes.ts';
import { powerName } from './words.ts';

export type Mode = 'Сведения' | 'Отношения' | 'Договоры' | 'Подкуп';

const note = (text: string): HTMLElement => el('p', { className: 'c-note', textContent: text });
const face = (scene: Scene, id: string, more = ''): HTMLElement => named(el('button', { type: 'button', className: 'sh-bare c-face', onclick: () => scene.go(id) }, flag(scene, id), el('small', { textContent: more || powerName(id) })), more ? `${powerName(id)}: ${more} за ход` : powerName(id));

/** Что о стране известно: коротко, строками. */
function info(scene: Scene, id: string, realms: Realms): HTMLElement[] {
  const { seen, me, state } = scene;
  const { powers } = seen.state.settings;
  const best = powers.map((p) => [p, relationOf(state, p, id)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  const own = realms.colonies.filter((c) => c.host === id).map((c) => powerName(c.tribe));
  const rows: readonly (readonly [string, string])[] = [
    [id === me ? 'Войска' : 'Войска на виду', armyWords(scene, id)],
    id === me ? ['Новый Свет', !realms.overseas ? '' : realms.tribes.length + realms.distant.length + realms.colonies.length ? 'открыт' : 'не открыт'] : ['Торговля с вами', tradeWords(scene, id) || 'не было'],
    powers.includes(id) ? ['Колонии', own.join(', ') || 'нет'] : ['Ближе всех', best[1] > 0 ? `${best[0] === me ? 'вы' : powerName(best[0])}, ${best[1]} из ${JOIN_RELATION}` : 'никто'],
  ];
  return [el('dl', { className: 'c-info' }, ...rows.filter(([, text]) => text).flatMap(([name, text]) => [el('dt', { textContent: name }), el('dd', { textContent: text })]))];
}

/** С кем у открытой страны война, союз и пакт — флагами. */
function relations(scene: Scene, id: string): HTMLElement[] {
  const kinds: readonly (readonly [Sign & ('war' | 'ally' | 'pact'), string, string])[] = [['war', 'Война', 'ни с кем'], ['ally', 'Союз', 'нет'], ['pact', 'Пакт', 'нет']];
  return kinds.map(([kind, name, none]) => {
    const ids = linkedWith(scene.state, scene.ties, id, kind);
    return el('div', { className: `c-link${ids.length ? '' : ' none'}` }, el('span', {}, sign(kind), el('b', { textContent: name })), el('div', {}, ...(ids.length ? ids.map((x) => face(scene, x)) : [el('small', { textContent: none })])));
  });
}

/** Подкуп: сколько платить открытой стране и кому уже платим. */
function bribe(scene: Scene, id: string): HTMLElement[] {
  const { seen, draft, me } = scene;
  const paid = Object.entries(aidPlanOf(seen, draft, me)).filter(([, sum]) => sum > 0);
  const can = checkAid(seen, draft, me, id, GIFT_STEPS[1]!);
  const now = id === me ? note('Коснитесь малой страны на карте, чтобы ей платить.') : can.ok || paid.some(([to]) => to === id) ? aidDeed(scene, id) : note(seen.state.settings.powers.includes(id) ? 'Державу не подкупить: платят только малым странам и племенам.' : `Платить нельзя: ${plain(can.reason)}.`);
  return [now, el('div', { className: 'c-paid' }, el('b', { textContent: 'Платим за ход' }), paid.length ? el('div', {}, ...paid.map(([to, sum]) => face(scene, to, String(sum)))) : el('small', { textContent: 'никому' }))];
}

export function modePanel(mode: Mode, scene: Scene, id: string, realms: Realms, asking: Asking): HTMLElement[] {
  const head = countryHead(scene, id, realms);
  if (mode === 'Сведения') return [el('div', { className: 'c-who' }, head), ...info(scene, id, realms)];
  if (mode === 'Отношения') return [el('div', { className: 'c-who' }, head), el('div', { className: 'c-links' }, ...relations(scene, id))];
  const host = realms.colonies.find((c) => c.tribe === id)?.host;
  const distant = realms.distant.includes(id);
  const who = el('div', { className: 'c-who' }, head, id !== scene.me && !host && !distant && countryScale(scene, id, realms));
  if (mode === 'Подкуп') return [who, ...bribe(scene, id)];
  const text = id === scene.me ? 'Коснитесь страны на карте, чтобы вести с ней дела.' : host ? 'Дела колонии ведёт её хозяин.' : distant ? 'Столица не открыта. Дела начнутся, когда её увидит разведка или корабль.' : '';
  return [who, el('div', { className: 'deeds' }, ...(text ? [note(text)] : deeds(scene, id, asking, realms.tribes.includes(id))))];
}
