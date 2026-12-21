// Склад «Хозяйства»: иконка и остаток после приказов этого хода; нуль — бледный. Сырьё с карты — кнопка: «+n» — сколько привезли за прошлый ход, не везли — значок того, кто сделает следующий шаг; касание ведёт на карту к тому, кто его даст.
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { stockLeft } from './economyLimits.ts';
import { amount, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import type { Worker } from './supply.ts';
import { word } from './words.ts';

/** Столько товаров встаёт на телефоне в две строки с числом сбоку; больше — число под иконкой. */
const WIDE = 12;

/** Сырьё с карты: откуда оно и что привезли. */
export interface Land {
  /** Кто даст товар; нет — со своих клеток его не взять. */
  worker(good: Good): Worker | null;
  readonly came: Partial<Record<Good, number>>;
  go(good: Good): void;
}

const WHO: Record<Worker, string> = { builder: 'строитель поднимет клетку', engineer: 'сперва инженер проведёт к ней дорогу', explorer: 'сперва исследователь найдёт руду' };

/** `extra` — то, что встаёт в конце склада: выручка рынка. */
export function showStock(bar: HTMLElement, { seen, me }: Scene, draft: Draft, extra: HTMLElement | null = null, land: Land | null = null): void {
  const left = stockLeft(seen, draft, me);
  bar.classList.toggle('dense', left.length > WIDE);
  bar.style.setProperty('--cols', String(Math.max(6, Math.ceil(left.length / 2))));
  fill(bar, ...left.map(([good, n]) => {
    const node = amount(good, n, n < 0);
    const who = land?.worker(good);
    if (!land || !who) return node.classList.toggle('zero', n === 0), node;
    const came = land.came[good] ?? 0;
    const said = `${word('good', good)}: ${n}, привезли за ход ${came}. С клеток карты: ${WHO[who]}`;
    // Не везут — рядом тот, кто даст: строитель или исследователь.
    const tail = came ? el('small', { className: 'came', textContent: `+${came}` }) : el('span', { className: 'who' }, icon(who));
    return el('button', { type: 'button', className: 'amt from', title: said, ariaLabel: said, onclick: () => land.go(good) }, ...node.childNodes, tail);
  }), extra);
}
