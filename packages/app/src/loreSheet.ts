// «Летопись» рода войск: лист из воинского устава поверх «Казармы», три главы с зарисовками пером: приёмы, составы, как не надо. Приёмы — hireLore.ts, их расстановка — loreScenes.ts; составы и ошибки — loreSquads.ts, перо — lorePen.ts, вид — lore.css.
import type { RegimentKind } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { armKinds, eraOf } from './economyKinds.ts';
import { figure, titled } from './economyParts.ts';
import { kindIn } from './hireDuels.ts';
import { deeds, isPike } from './hireLore.ts';
import { TALL, WIDE, scenery, shade, stroke } from './lorePen.ts';
import { SCENES, type Man, type Scene } from './loreScenes.ts';
import { slips, squads, type Squad } from './loreSquads.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

const svg = (className: string, inside: string): HTMLElement => {
  const node = el('i', { className });
  node.innerHTML = `<svg viewBox="0 0 ${WIDE} ${TALL}">${inside}</svg>`;
  return node;
};

/** Зарисовка: за полками — местность, на ней те же фигуры, что в казарме, поверх — стрелки. */
function picture(kind: RegimentKind, scene: Scene): HTMLElement {
  const man = (foe: boolean) => ([who, x, y, tall]: Man): HTMLElement => {
    const fig = figure('regiments', who === 'me' ? kind : (kindIn(who, eraOf(kind)) ?? armKinds(who)[0]!));
    fig.classList.toggle('lo-turn', foe);
    Object.assign(fig.style, { left: `${(x / WIDE) * 100}%`, bottom: `${(1 - y / TALL) * 100}%`, height: `${(tall / TALL) * 100}%` });
    return fig;
  };
  // Кто дальше, тот раньше: ближний его заслоняет.
  const deep = (men: readonly Man[]): Man[] => [...men].sort((a, b) => a[2] - b[2]);
  return el('div', { className: 'lo-pic', ariaHidden: 'true' },
    svg('lo-land', scenery(scene) + [...scene.ours, ...scene.foes].map(([, x, y, tall]) => shade(x, y, tall * 0.8)).join('')),
    ...deep(scene.ours).map(man(false)), ...deep(scene.foes).map(man(true)),
    svg('lo-marks', scene.marks.map(stroke).join('')));
}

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

export function loreSheet(kind: RegimentKind, close: () => void): HTMLElement {
  const name = titled(word('regiment', kind));
  const shut = named(button('×', close, 'sh-x lo-shut'), 'Закрыть');
  const body = el('div', { className: 'lo-body' });
  let page = 0;
  const tabs = PAGES.map(([title], i) => button(title, () => turn(i), 'sh-bare lo-tab'));
  const turn = (to: number): void => {
    page = to;
    tabs.forEach((tab, i) => { tab.classList.toggle('on', i === to); tab.ariaPressed = String(i === to); });
    body.replaceChildren(...PAGES[to]![1](kind));
    body.scrollTop = 0;
  };
  turn(0);
  // `tabIndex` — чтобы и после касания листа Esc доходил сюда.
  const veil = el('div', { className: 'lore', onclick: (event: MouseEvent) => event.target === veil && close() },
    el('div', { className: 'lo-sheet', role: 'dialog', ariaModal: 'true', ariaLabel: `Летопись: ${name}`, tabIndex: -1 }, shut,
      el('header', { className: 'lo-head' }, el('h2', { textContent: `${name} в бою` }), el('nav', { className: 'lo-tabs' }, ...tabs),
        el('p', {}, el('span', { className: 'lo-our', textContent: 'синими чернилами — наши' }), ', ', el('span', { className: 'lo-foe', textContent: 'красными — враг' }))),
      body));
  veil.onkeydown = (event) => {
    if (event.key === 'Escape') close();
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step || !PAGES[page + step]) return;
    turn(page + step);
    tabs[page]!.focus({ preventScroll: true });
  };
  queueMicrotask(() => shut.focus());
  return veil;
}
