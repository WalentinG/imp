// «Ведомости» окном поверх карты: шапка, главная новость во всю ширину и две колонки — «За границей» и «У нас». Содержание — `gazette.ts`, вид — gazette.css.
import { el } from './dom.ts';
import type { Gazette, News } from './gazette.ts';
import { flagImg, signOf } from './signView.ts';

function note({ kind, head, text, sign, sides, mine }: News, main = false): HTMLElement {
  return el('article', { className: `gz-note ${kind}${main ? ' lead' : ''}${mine ? ' mine' : ''}` },
    el('div', { className: 'gz-art' }, sides[0] ? flagImg(sides[0]) : null, el('i', {}, signOf(sign)), sides[1] ? flagImg(sides[1]) : null),
    el('div', { className: 'gz-text' }, el('h3', { textContent: head }), el('p', { textContent: text })));
}

/** `done` — газету сложили. */
export function gazetteView({ line, world, home }: Gazette, done: () => void): HTMLElement {
  const [main, ...rest] = [...world, ...(world.length ? [] : home)];
  const ours = world.length ? home : [];
  const column = (title: string, list: readonly News[]): HTMLElement | null => list.length ? el('section', { className: 'gz-col' }, el('h4', { textContent: title }), ...list.map((n) => note(n))) : null;
  const [left, right] = [column(world.length ? 'За границей' : 'У нас', rest), column('У нас', ours)];
  const close = (): void => (veil.remove(), done());
  const veil = el('div', { className: 'gazette' }, el('div', { className: 'gz-sheet', role: 'dialog', ariaLabel: 'Новости' },
    el('header', { className: 'gz-head' }, el('h2', { textContent: 'Ведомости' }), el('p', { textContent: line })),
    el('div', { className: 'gz-body' }, note(main!, true), (left || right) && el('div', { className: left && right ? 'gz-cols' : 'gz-cols one' }, left, right)),
    el('button', { type: 'button', className: 'sh-step grand gz-go', textContent: 'Дальше', onclick: close })));
  veil.onkeydown = (e) => void (e.key === 'Escape' && close());
  return veil;
}
