// Синее полотно «Хозяйства»: товары раздела в ряд — картинка, остаток после приказов хода и мелко «из …», если что-то уже потрачено. Вид — economy.css.
// Нуль бледный, нехватка красная, закрытый наукой — серый оттиск. Цена выбранного подсвечена. Касание ведёт туда, где товар берут: сырьё — на карту к тому, кто его даст, изделие — на «Завод», деньги — на «Рынок».
import type { Good } from '@imp/rules/content';
import { el, fill } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { named } from './shellParts.ts';
import { clothRow, type ShelfName, type Ware } from './stockShelf.ts';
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

function ware({ good, n, was, raw, shut, tech }: Ware, asked: boolean, from: Sources): HTMLElement {
  const name = titled(word('good', good));
  const pic = figure('goods', good);
  if (shut) return named(el('span', { className: 'ware shut', role: 'img' }, pic), `${name}: откроет наука${tech ? ` «${tech}»` : ''}`);
  const who = raw ? from.worker(good) : null;
  const came = from.came[good] ?? 0;
  const [go, tail] = good === 'money' ? [from.market, from.sale > 0 ? `изделия на рынке дадут +${from.sale}` : '']
    : !raw ? [from.plant, 'делает завод']
    : who ? [() => from.land(who), came ? `привезли за ход ${came}` : WHO[who]] : [null, came ? `привезли за ход ${came}` : ''];
  const said = `${name}: ${n < 0 && good !== 'money' ? `не хватает ${-n}` : n}${tail && `, ${tail}`}`;
  const inside = [pic, el('span', { className: 'ware-label', textContent: name }), el('b', { textContent: String(n).replace('-', '−') }),
    n !== was && good !== 'money' && el('small', { textContent: `из ${was}` }),
    // Нет ни на складе, ни в пути — у картинки тот, кто даст.
    !n && !was && !came && who && el('i', { className: 'ware-who' }, icon(who))];
  const look = ['ware', n < 0 ? 'bad' : !n && 'zero', asked && 'asked'].filter(Boolean).join(' ');
  return named(go ? el('button', { type: 'button', className: look, onclick: go }, ...inside) : el('span', { className: look, role: 'img' }, ...inside), said);
}

export function showCloth(bar: HTMLElement, { seen, me }: Scene, draft: Draft, { shelf, price = {} }: Cloth, from: Sources): void {
  const wares = clothRow(seen, draft, me, shelf, price);
  bar.className = `stock ${shelf}`;
  fill(bar, ...wares.map((w) => ware(w, !!price[w.good], from)));
}
