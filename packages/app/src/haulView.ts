// Перевозка в поле «Хозяйства»: короткая строка — трюмы, главное из груза, пропадающее; касание раскрывает весь список.
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { headline, type Freight, type Haul } from './haul.ts';
import { icon } from './icons.ts';
import { word } from './words.ts';

const said = ({ good, land, water, lost }: Freight): string =>
  `${word('good', good)}: по суше ${land}, по воде ${water}${lost ? `, пропадёт ${lost}` : ''}`;

/** Строка списка: товар, суша, вода, пропадёт. */
const row = (f: Freight): HTMLElement =>
  el('tr', { title: said(f) },
    el('td', {}, figure('goods', f.good)),
    el('td', { textContent: f.land ? String(f.land) : '' }),
    el('td', { textContent: f.water ? String(f.water) : '' }),
    el('td', { className: f.lost ? 'bad' : '', textContent: f.lost ? `−${f.lost}` : '' }));

/** `limit` — сколько товаров видно в строке без касания. */
export function haulView(haul: Haul, limit: number): HTMLElement {
  const full = haul.holds > 0 && haul.used >= haul.holds && haul.lost > 0;
  const holds = `трюмы: перевозка займёт ${haul.used} из ${haul.holds}${full ? ', не хватает' : ''}`;
  const top = headline(haul, limit);
  const summary = el('summary', { title: 'перевозка за этот ход — коснитесь, чтобы увидеть весь груз', ariaLabel: `перевозка за ход; ${holds}; пропадёт ${haul.lost}` },
    el('span', { className: `hh${full ? ' bad' : ''}`, title: holds }, icon('ship:merchant'), el('b', { textContent: `${haul.used}/${haul.holds}` })),
    el('span', { className: 'hg' }, ...top.map((f) => el('span', { className: 'hi', title: said(f) }, figure('goods', f.good), el('b', { textContent: `+${f.land + f.water}` })))),
    haul.lost > 0 && el('span', { className: 'hl bad', title: `выработано, но не вывезут: ${haul.lost}` }, el('b', { textContent: `−${haul.lost}` })));
  const head = el('tr', {}, el('th'), el('th', { title: 'по суше' }, icon('town')), el('th', { title: 'по воде, в трюмах' }, icon('port')), el('th', { title: 'пропадёт: нет пути, мал уровень перевозки или не хватило трюмов', textContent: '−' }));
  const list = el('div', { className: 'hpop' },
    haul.goods.length ? el('table', {}, el('thead', {}, head), el('tbody', {}, ...haul.goods.map(row))) : el('p', { textContent: 'ничего не везут' }));
  return el('details', { className: 'haul' }, summary, list);
}
