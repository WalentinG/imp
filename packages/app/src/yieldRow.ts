// Строка карточки клетки: товар клетки, его уровень точками и стрелкой — куда он идёт. Те же иконки, что на складе и в «Хозяйстве».
import type { Yield } from './cellYield.ts';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import { word } from './words.ts';

const sign = (name: string): HTMLElement | null => (name.startsWith('worker:') ? figure('workers', name.slice(7)) : icon(name));

/** Уровень точками: закрашено — построено. */
const pips = (level: number, max: number): HTMLElement =>
  el('span', { className: 'pips' }, ...Array.from({ length: max }, (_, i) => el('i', { className: i < level ? 'on' : '' })));

export function yieldRow(y: Yield): HTMLElement {
  if (!y.good) {
    const say = `Руда не разведана: может найтись ${y.maybe.map((g) => word('good', g)).join(', ')}`;
    return el('div', { className: 'gives maybe', title: say, role: 'img', ariaLabel: say }, ...y.maybe.map(sign), el('b', { textContent: '?' }));
  }
  const name = word('good', y.good);
  const say = `${name}: уровень ${y.level} из ${y.max} → ${y.uses.map((u) => u.name).join(', ')}`;
  return el('div', { className: 'gives', title: say, role: 'img', ariaLabel: say },
    el('span', { className: 'gv' }, sign(y.good), pips(y.level, y.max)),
    el('span', { className: 'to', textContent: '→' }),
    ...y.uses.map((u) => el('span', { className: 'use', title: u.name }, sign(u.sign))));
}
