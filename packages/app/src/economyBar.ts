// Полотно склада: остатки после приказов. Названия и источники доступны через named.
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { named } from './shellParts.ts';
import { clothRow, isFood, type ShelfName, type Ware } from './stockShelf.ts';
import type { Worker } from './supply.ts';
import { word } from './words.ts';

/** Что на полотне у раздела. */
export interface Cloth {
  readonly shelf: ShelfName;
  /** Цена выбранного: эти товары подсвечены. */
  readonly price?: Readonly<Record<string, number>>;
}

/** Откуда товары и куда ведёт касание. */
export interface Sources {
  /** Кто даст сырьё; нет — со своих клеток его не взять. */
  worker(good: Good): Worker | null;
  /** Привезли за прошлый ход. */
  readonly came: Partial<Record<Good, number>>;
  /** Выручка, если продать изделия на рынке. */
  readonly sale: number;
  land(worker: Worker): void;
  plant(): void;
  market(): void;
}

const WHO: Record<Worker, string> = { builder: 'строитель поднимет клетку', engineer: 'инженер проведёт дорогу', explorer: 'исследователь найдёт руду' };

function ware({ good, n, raw, shut, tech }: Ware, asked: boolean, from: Sources): HTMLElement {
  const name = titled(word('good', good));
  const pic = figure('goods', good);
  if (shut) return named(el('span', { className: 'ware shut', role: 'img' }, pic), `${name}: откроет наука${tech ? ` «${tech}»` : ''}`);
  const who = raw ? from.worker(good) : null;
  const came = from.came[good] ?? 0;
  const [go, tail] = good === 'money' ? [from.market, from.sale > 0 ? `изделия на рынке дадут +${from.sale}` : '']
    : !raw ? [from.plant, 'делает завод']
    : who ? [() => from.land(who), came ? `привезли за ход ${came}` : WHO[who]] : [null, came ? `привезли за ход ${came}` : ''];
  const said = `${name}: ${n < 0 && good !== 'money' ? `не хватает ${-n}` : n}${tail && `, ${tail}`}`;
  const inside = [pic, el('b', { textContent: String(n).replace('-', '−') })];
  const look = ['ware', n < 0 ? 'bad' : !n && 'zero', asked && 'asked', isFood(good) && 'edible'].filter(Boolean).join(' ');
  return named(go ? el('button', { type: 'button', className: look, onclick: go }, ...inside) : el('span', { className: look, role: 'img' }, ...inside), said);
}

export function showCloth(bar: HTMLElement, { seen, me }: Scene, draft: Draft, { shelf, price = {} }: Cloth, from: Sources): void {
  const wares = clothRow(seen, draft, me, shelf, price);
  bar.className = `stock ${shelf}`;
  const tile = (w: Ware): HTMLElement => ware(w, !!price[w.good], from);
  if (shelf === 'raw') {
    const group = (raw: boolean, ariaLabel: string): HTMLElement =>
      el('div', { className: 'ware-row', role: 'group', ariaLabel }, ...wares.filter((w) => w.raw === raw).map(tile));
    fill(bar, group(true, 'Еда и сырьё'), group(false, 'Изделия'));
  } else fill(bar, ...wares.map(tile));
}
