// Склад «Хозяйства»: все товары хозяйства двумя полками без подписей — сырьё и изделия, иконка и остаток после приказов хода под ней.
// Нуль бледный, нехватка красная, закрытый наукой — серый оттиск без числа, в подсказке — какая наука его откроет.
// Сырьё с карты — кнопка: «+n» — сколько привезли за прошлый ход, не везли — значок того, кто сделает следующий шаг; касание ведёт на карту к нему.
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { shelfWares, type Ware } from './stockShelf.ts';
import type { Worker } from './supply.ts';
import { word } from './words.ts';

/** Сырьё с карты: откуда оно и что привезли. */
export interface Land {
  /** Кто даст товар; нет — со своих клеток его не взять. */
  worker(good: Good): Worker | null;
  readonly came: Partial<Record<Good, number>>;
  go(good: Good): void;
}

const WHO: Record<Worker, string> = { builder: 'строитель поднимет клетку', engineer: 'сперва инженер проведёт к ней дорогу', explorer: 'сперва исследователь найдёт руду' };

function ware({ good, n, shut, tech }: Ware, land: Land | null): HTMLElement {
  const name = word('good', good);
  if (shut) {
    const said = `${name}: откроет наука${tech ? ` «${tech}»` : ''}`;
    return el('span', { className: 'ware shut', title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: '·' }));
  }
  const state = n < 0 ? ' bad' : n === 0 ? ' zero' : '';
  const who = land?.worker(good);
  if (!land || !who) {
    const said = `${name}: ${n}${n < 0 ? ', не хватает' : ''}`;
    return el('span', { className: `ware${state}`, title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: String(n) }));
  }
  const came = land.came[good] ?? 0;
  const said = `${name}: ${n}, привезли за ход ${came}. С клеток карты: ${WHO[who]}`;
  // Не везут — у иконки тот, кто даст: строитель, инженер или исследователь.
  const tail = came ? el('small', { className: 'came', textContent: `+${came}` }) : el('span', { className: 'who' }, icon(who));
  return el('button', { type: 'button', className: `ware from${state}`, title: said, ariaLabel: said, onclick: () => land.go(good) }, figure('goods', good), el('b', { textContent: String(n) }), tail);
}

/** `extra` — то, что встаёт в конце склада: выручка рынка. */
export function showStock(bar: HTMLElement, { seen, me }: Scene, draft: Draft, extra: HTMLElement | null = null, land: Land | null = null): void {
  const wares = shelfWares(seen, draft, me);
  // Полки без подписей: их и так разделяет черта, а большим числам нужно место. Имя полки — только для чтения с экрана.
  const shelf = (title: string, raw: boolean): HTMLElement =>
    el('div', { className: `shelf${raw ? ' raw' : ''}`, role: 'group', ariaLabel: title }, el('div', { className: 'wares' }, ...wares.filter((w) => w.raw === raw).map((w) => ware(w, land))));
  fill(bar, shelf('Сырьё', true), shelf('Изделия', false), extra);
}
