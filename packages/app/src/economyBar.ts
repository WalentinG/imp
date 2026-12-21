// Склад «Хозяйства»: иконка и остаток после приказов этого хода; нуль — бледный.
import { fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { stockLeft } from './economyLimits.ts';
import { amount, type Scene } from './economyParts.ts';

/** Столько товаров встаёт на телефоне в две строки с числом сбоку; больше — число под иконкой. */
const WIDE = 12;

/** `extra` — то, что встаёт в конце склада: выручка рынка. */
export function showStock(bar: HTMLElement, { seen, me }: Scene, draft: Draft, extra: HTMLElement | null = null): void {
  const left = stockLeft(seen, draft, me);
  bar.classList.toggle('dense', left.length > WIDE);
  bar.style.setProperty('--cols', String(Math.max(6, Math.ceil(left.length / 2))));
  fill(bar, ...left.map(([good, n]) => {
    const node = amount(good, n, n < 0);
    node.classList.toggle('zero', n === 0);
    return node;
  }), extra);
}
