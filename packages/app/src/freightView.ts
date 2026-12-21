// Вкладка «Перевозка»: сверху трюмы, ниже порт за портом — откуда, куда и товары картинками, внизу — что пропадёт и почему.
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { WHY, type Freight, type Lost, type PortLoad } from './freight.ts';
import { icon } from './icons.ts';
import { word } from './words.ts';

type Cell = PortLoad['cell'];

/** Товары картинками с числом; `minus` — пропадают. */
export function wares(goods: Readonly<Record<string, number | undefined>>, minus = false): HTMLElement {
  return el('span', { className: `fgoods${minus ? ' lost' : ''}` }, ...Object.entries(goods).filter(([, n]) => n).map(([good, n]) =>
    el('span', { className: 'fw', title: `${word('good', good)}: ${minus ? '−' : ''}${n}` }, figure('goods', good), el('b', { textContent: `${minus ? '−' : ''}${n}` }))));
}

const port = (load: PortLoad, capital: string, go: (cell: Cell) => void): HTMLElement =>
  el('button', { type: 'button', className: 'fport', title: `${load.name} → ${capital}`, onclick: () => go(load.cell) },
    el('span', { className: 'froute' }, icon('port'), el('b', { textContent: load.name }), load.name !== capital && el('i', { textContent: '→' }), load.name !== capital && el('small', { textContent: capital })),
    wares(load.goods));

const loss = (lost: Lost): HTMLElement =>
  el('div', { className: 'flost' }, wares(lost.goods, true), el('small', { textContent: lost.by ? `${WHY.caught}: ${lost.by}` : WHY[lost.why] }));

/** `planned` — до хода («пропадёт»), иначе после («пропало»). Касание порта ведёт на его клетку. `head` — своя строка трюмов вместо «трюмы X из Y». */
export function freightView(f: Freight, planned: boolean, go: (cell: Cell) => void, head?: HTMLElement): HTMLElement[] {
  const full = f.holds > 0 && f.used >= f.holds;
  const parts: (HTMLElement | false | undefined)[] = [
    head ?? el('div', { className: `fholds${full ? ' full' : ''}` }, icon('ship:merchant'), el('span', { textContent: 'трюмы' }), el('b', { textContent: `${f.used} из ${f.holds}` })),
    f.ports.length
      ? el('div', { className: 'fports' }, ...f.ports.map((p) => port(p, f.capital, go)))
      : el('p', { className: 'calm', textContent: planned ? 'По воде ничего не повезут.' : 'По воде ничего не везли.' }),
    Object.values(f.land).some(Boolean) && el('div', { className: 'fland' }, icon('town'), el('small', { textContent: 'по суше' }), wares(f.land)),
    f.riches && el('div', { className: 'fland' }, icon('gold'), el('small', { textContent: `богатства → ${f.riches.money}` }), wares(f.riches.goods)),
    f.lost.length > 0 && el('div', { className: 'flosts' }, el('h4', { textContent: planned ? 'Пропадёт' : 'Пропало' }), ...f.lost.map(loss)),
  ];
  return parts.filter((x): x is HTMLElement => !!x);
}
