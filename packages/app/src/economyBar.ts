// Склад «Хозяйства»: иконка и остаток после приказов этого хода. И полоска труда.
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { stockLeft } from './economyLimits.ts';
import { labor } from './economyNeeds.ts';
import { amount, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';

/** Столько товаров встаёт на телефоне в две строки с числом сбоку; больше — число под иконкой. */
const WIDE = 12;

export function showStock(bar: HTMLElement, { seen, me }: Scene, draft: Draft): void {
  const left = stockLeft(seen, draft, me);
  bar.classList.toggle('dense', left.length > WIDE);
  bar.style.setProperty('--cols', String(Math.max(6, Math.ceil(left.length / 2))));
  fill(bar, ...left.map(([good, n]) => amount(good, n, n < 0)));
}

export function laborBar(): { root: HTMLElement; show(scene: Scene, draft: Draft): void } {
  const done = el('i');
  const text = el('b');
  const root = el('div', { className: 'labor', role: 'img' }, icon('work'), el('span', {}, done), text);
  return {
    root,
    show({ seen, me }, draft) {
      const { asked, have } = labor(seen, draft, me);
      root.classList.toggle('bad', asked > have);
      root.title = root.ariaLabel = `труд: занято ${asked}, есть ${have}`;
      done.style.width = `${Math.min(100, have ? (asked * 100) / have : 0)}%`;
      text.textContent = `${asked} / ${have}`;
    },
  };
}
