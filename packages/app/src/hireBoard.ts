// Найм, правая половина листа: доска родов раздела; на телефоне — ряд, листается вбок. Касание выбирает.
import { button, el } from './dom.ts';
import { countOf } from './economyOrders.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { codePic, lackOf, roomFor } from './hireDeal.ts';
import { faceName, type Portrait } from './hirePortrait.ts';
import type { HireSection, Recruit } from './hireRoster.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

const LOOK: Readonly<Record<HireSection, string>> = { Армия: 'hr-army', Флот: 'hr-fleet', Рабочие: 'hr-folk', Отряды: 'hr-crew' };
/** Докуда долистали ряд телефона: перерисовка его не сбрасывает. */
const scrolled = new Map<HireSection, number>();

export function board(scene: Scene, section: HireSection, all: readonly Recruit[], now: Recruit, pick: (id: string) => void, compare: Portrait['compare']): HTMLElement {
  const tile = (one: Recruit): HTMLElement => {
    const n = countOf(scene.seen, scene.draft, scene.me, one.line);
    const lack = one.tech || n || roomFor(scene, one.line) ? null : lackOf(scene, one.line);
    const b = button('', () => pick(one.id), ['sh-bare hr-tile', one === now && 'on', one.tech && 'shut', lack && 'poor'].filter(Boolean).join(' '));
    named(b, `${faceName(one)}${one.tech ? ` · откроет «${one.tech}»` : n ? ` · +${n}` : ''}`);
    b.ariaPressed = String(one === now);
    b.append(figure(one.art, one.of), el('b', { textContent: titled(one.name) }));
    if (one.tech) b.append(el('span', { className: 'hr-tech' }, icon('Наука'), el('small', { textContent: one.tech })));
    else if (n) b.append(el('span', { className: 'hr-count', textContent: `+${n}` }));
    else if (lack) b.append(el('span', { className: 'hr-lack', title: `не хватает: ${word('good', word('worker', lack.code))}` }, codePic(lack.code), `−${lack.n}`));
    if (one !== now) {
      b.onmouseenter = () => compare(one.stats);
      b.onmouseleave = () => compare(null);
    }
    return b;
  };
  const tiles = all.map(tile);
  const root = el('div', { className: `hr-board ${LOOK[section]}` }, ...tiles);
  root.onscroll = () => void scrolled.set(section, root.scrollLeft);
  // Лист встанет на место сразу после этого показа — тогда и листаем.
  queueMicrotask(() => {
    const on = tiles[all.indexOf(now)]!;
    const [left, wide] = [scrolled.get(section) ?? 0, root.clientWidth];
    root.scrollLeft = on.offsetLeft < left ? on.offsetLeft : Math.max(left, on.offsetLeft + on.offsetWidth - wide);
  });
  return root;
}
