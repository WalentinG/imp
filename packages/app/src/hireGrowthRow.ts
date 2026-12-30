// Строка «Улучшение» под портретом: фигуры рода от старой к новой, закрытые бледны и названы наукой. Касание показывает числа вида. Данные — hireGrowth.ts, вид — growth.css.
import { button, el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { codePic } from './hireDeal.ts';
import type { Growth, Step } from './hireGrowth.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';

/** `now` — вид на портрете; `look` — показать другой, `null` — вернуть его. */
export function growthRow({ steps, heir }: Growth, now: string, look: (step: Step | null) => void): HTMLElement {
  const title = el('h3', { textContent: 'Улучшение' });
  if (heir) return el('div', { className: 'gr-row gr-heir' }, title, el('p', { textContent: heir.text }), figure('regiments', heir.of));
  const at = steps.findIndex(({ of }) => of === now);
  const price = el('p');
  // На телефоне портрет с числами ушёл вверх, поэтому числа стоят и здесь.
  const numbers = el('p', { className: 'gr-nums' });
  /** Цена того, на кого смотрят; смотрят на своего или старого — следующего. */
  const say = (seen: number): void => {
    const step = steps[seen > at ? seen : at + 1];
    price.replaceChildren(...(step ? [step === steps[at + 1] ? 'до следующего' : 'сразу до этого', ...Object.entries(step.cost).map(([code, n]) => el('span', {}, codePic(code), el('b', { textContent: String(n) })))] : ['новее вида нет']));
  };
  const figures = steps.map((step, i) => {
    const b = button('', () => show(b.ariaPressed === 'true' ? at : i), ['sh-bare gr-step', i === at && 'now', step.tech && 'shut'].filter(Boolean).join(' '));
    b.append(figure('regiments', step.of), el('b', { textContent: titled(step.name) }));
    if (step.tech) b.append(el('small', {}, icon('Наука'), step.tech));
    return named(b, `${titled(step.name)}${step.tech ? ` · откроет «${step.tech}»` : ''}`);
  });
  const show = (i: number): void => {
    figures.forEach((b, k) => (b.ariaPressed = String(k === i)));
    say(i);
    numbers.textContent = steps[i]!.stats.map(([name, n]) => `${name} ${n}`).join(' · ');
    look(i === at ? null : steps[i]!);
  };
  show(at);
  return el('div', { className: 'gr-row' }, el('div', { className: 'gr-head' }, title, price), el('div', { className: 'gr-line' }, ...figures), numbers);
}
