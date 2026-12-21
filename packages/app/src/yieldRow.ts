// Строка карточки клетки: товар клетки, его уровень точками и стрелкой — куда он идёт. Те же иконки, что на складе и в «Хозяйстве».
import type { Goal, Yield } from './cellYield.ts';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import { word } from './words.ts';

const sign = (name: string): HTMLElement | null => (name.startsWith('worker:') ? figure('workers', name.slice(7)) : icon(name));

/** Уровень точками: закрашено — построено. */
export const pips = (level: number, max: number): HTMLElement =>
  el('span', { className: 'pips' }, ...Array.from({ length: max }, (_, i) => el('i', { className: i < level ? 'on' : '' })));

/** `go` — касание значка «куда идёт»: открыть вкладку на этом месте; `tail` — что дописать в конец строки. */
export function yieldRow(y: Yield, go?: (goal: Goal) => void, tail: HTMLElement | null = null): HTMLElement {
  if (!y.good) {
    const say = `Руда не разведана: может найтись ${y.maybe.map((g) => word('good', g)).join(', ')}`;
    return el('div', { className: 'gives maybe', title: say, role: 'img', ariaLabel: say }, ...y.maybe.map(sign), el('b', { textContent: '?' }));
  }
  const name = word('good', y.good);
  const say = `${name}: уровень ${y.level} из ${y.max} → ${y.uses.map((u) => u.name).join(', ')}`;
  return el('div', { className: 'gives', title: say, ariaLabel: say },
    goodLevel(y.good, y.level, y.max),
    el('span', { className: 'to', textContent: '→' }),
    ...y.uses.map((u) => u.go && go
      ? el('button', { type: 'button', className: 'use', title: `${u.name} — открыть`, ariaLabel: `${u.name} — открыть`, onclick: () => go(u.go!) }, sign(u.sign))
      : el('span', { className: 'use', title: u.name }, sign(u.sign))), tail);
}

/** Значок товара с уровнем точками — один знак на карточке клетки и на «Науке». */
export const goodLevel = (good: string, level: number, max: number): HTMLElement =>
  el('span', { className: 'gv', title: `${word('good', good)}: уровень ${level} из ${max}` }, sign(good), pips(level, max));

/** Рецепт значками: сырьё → изделие. */
export const recipeSigns = (input: readonly string[], output: string): HTMLElement =>
  el('span', { className: 'gives', title: `${input.map((g) => word('good', g)).join(' + ')} → ${word('good', output)}` }, ...input.map(sign), el('span', { className: 'to', textContent: '→' }), sign(output));
