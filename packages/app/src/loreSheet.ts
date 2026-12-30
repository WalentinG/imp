// «Летопись» рода войск: лист из воинского устава поверх «Казармы» — приёмы с зарисовками пером. Тексты — hireLore.ts, расстановка — loreScenes.ts, перо — lorePen.ts, вид — lore.css.
import type { RegimentKind } from '@imp/rules/content';
import { button, el } from './dom.ts';
import { armKinds, eraOf } from './economyKinds.ts';
import { figure, titled } from './economyParts.ts';
import { kindIn } from './hireDuels.ts';
import { deeds, isPike } from './hireLore.ts';
import { TALL, WIDE, scenery, shade, stroke } from './lorePen.ts';
import { SCENES, type Man, type Scene } from './loreScenes.ts';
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

export function loreSheet(kind: RegimentKind, close: () => void): HTMLElement {
  const name = titled(word('regiment', kind));
  const shut = named(button('×', close, 'sh-x lo-shut'), 'Закрыть');
  const entries = deeds(kind, isPike(kindIn('lineInfantry', eraOf(kind))!)).map(({ title, text, scene }, i) =>
    el('article', { className: 'lo-deed' }, picture(kind, SCENES[scene]), el('h3', {}, el('b', { textContent: `${ROMAN[i]}.` }), ` ${title}`), el('p', { textContent: text })));
  // `tabIndex` — чтобы и после касания листа Esc доходил сюда.
  const veil = el('div', { className: 'lore', onclick: (event: MouseEvent) => event.target === veil && close() },
    el('div', { className: 'lo-sheet', role: 'dialog', ariaModal: 'true', ariaLabel: `Летопись: ${name}`, tabIndex: -1 }, shut,
      el('header', { className: 'lo-head' }, el('h2', { textContent: `${name} в бою` }),
        el('p', {}, el('span', { className: 'lo-our', textContent: 'синими чернилами — наши' }), ', ', el('span', { className: 'lo-foe', textContent: 'красными — враг' }))),
      el('div', { className: 'lo-body' }, ...entries)));
  veil.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return veil;
}
