// «Летопись» рода войск: лист из воинского устава поверх «Казармы», четыре главы: приёмы, составы, как не надо, форт. Приёмы — hireLore.ts, их расстановка — loreScenes.ts; составы и ошибки — loreSquads.ts, форт — siegePage.ts, зарисовка — lorePicture.ts, вид — lore.css.
import type { RegimentKind } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { eraOf } from './economyKinds.ts';
import { titled } from './economyParts.ts';
import { kindIn } from './hireDuels.ts';
import { deeds, isPike } from './hireLore.ts';
import { picture } from './lorePicture.ts';
import { SCENES } from './loreScenes.ts';
import { slips, squads, type Squad } from './loreSquads.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const numbered = (title: string, i: number): (string | HTMLElement)[] => [el('b', { textContent: `${ROMAN[i]}.` }), ` ${title}`];

/** «Пикинёры 2, рыцари 1»: ближний ряд первым, как его и видно. */
function roll(kinds: readonly RegimentKind[], fort = 0): string {
  const list = [...new Set(kinds)].reverse().map((kind) => `${word('regiment', kind)}\u00a0${kinds.filter((k) => k === kind).length}`);
  return titled([...list, ...(fort ? [`форт\u00a0${ROMAN[fort - 1]}`] : [])].join(', '));
}

const deedPage = (kind: RegimentKind): HTMLElement[] => deeds(kind, isPike(kindIn('lineInfantry', eraOf(kind))!)).map(({ title, text, scene }, i) =>
  el('article', { className: 'lo-deed' }, picture(kind, SCENES[scene]), el('h3', {}, ...numbered(title, i)), el('p', { textContent: text })));

const squadPage = (kind: RegimentKind, list: readonly Squad[]): HTMLElement[] => list.map(({ title, why, ours, foes, fort, wins, scene }, i) =>
  el('article', { className: 'lo-deed lo-squad' }, picture(kind, scene),
    el('p', { className: 'lo-roll' }, el('span', { className: 'lo-our', textContent: roll(ours) }), el('span', { className: 'lo-foe', textContent: roll(foes, fort) })),
    el('h3', {}, el('span', {}, ...numbered(title, i)), el('small', { textContent: `побед ${wins} из 10` })), el('p', { textContent: why })));

/** Главы летописи: имя на закладке и записи. */
const PAGES: readonly (readonly [name: string, fill: (kind: RegimentKind) => HTMLElement[]])[] = [
  ['Приёмы', deedPage],
  ['Составы', (kind) => squadPage(kind, squads(kind))],
  ['Как не надо', (kind) => squadPage(kind, slips(kind))],
];

/** `siege` рисует главу «Форт»: она зависит от того, кого игрок уже нанимает. */
export function loreSheet(kind: RegimentKind, siege: () => HTMLElement[], close: () => void): HTMLElement {
  const name = titled(word('regiment', kind));
  const shut = named(button('×', close, 'sh-x lo-shut'), 'Закрыть');
  const body = el('div', { className: 'lo-body' });
  const inks = el('p', {}, el('span', { className: 'lo-our', textContent: 'синими чернилами — наши' }), ', ', el('span', { className: 'lo-foe', textContent: 'красными — враг' }));
  const wars = el('p', { textContent: 'наименьшее войско, что возьмёт форт в восьми боях из десяти; гарнизон — два полка' });
  const pages = [...PAGES, ['Форт', siege] as const];
  const title = el('h2');
  let page = 0;
  const tabs = pages.map(([title], i) => button(title, () => turn(i), 'sh-bare lo-tab'));
  const turn = (to: number): void => {
    page = to;
    tabs.forEach((tab, i) => { tab.classList.toggle('on', i === to); tab.ariaPressed = String(i === to); });
    const fort = to === PAGES.length;
    body.classList.toggle('sg-body', fort);
    title.textContent = fort ? 'Как брать форт' : `${name} в бою`;
    [inks.hidden, wars.hidden] = [fort, !fort];
    body.replaceChildren(...pages[to]![1](kind));
    body.scrollTop = 0;
  };
  turn(0);
  // `tabIndex` — чтобы и после касания листа Esc доходил сюда.
  const veil = el('div', { className: 'lore', onclick: (event: MouseEvent) => event.target === veil && close() },
    el('div', { className: 'lo-sheet', role: 'dialog', ariaModal: 'true', ariaLabel: `Летопись: ${name}`, tabIndex: -1 }, shut,
      el('header', { className: 'lo-head' }, title, el('nav', { className: 'lo-tabs' }, ...tabs), inks, wars),
      body));
  veil.onkeydown = (event) => {
    if (event.key === 'Escape') close();
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step || !pages[page + step]) return;
    turn(page + step);
    tabs[page]!.focus({ preventScroll: true });
  };
  queueMicrotask(() => shut.focus());
  return veil;
}
