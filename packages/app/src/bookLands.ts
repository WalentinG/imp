// Раздел «Земли» «Книги» (в оригинале Terrain Book, F9): сверху перевозка хода целиком, ниже — каждая своя область,
// что она даёт и что из этого не вывезти. Касание области — карта смотрит на её город.
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { figure } from './economyParts.ts';
import { haulOf, type Haul } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { icon } from './icons.ts';
import { landsOf, type Land, type Yield } from './lands.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

export interface BookPage {
  readonly name: string;
  /** Имя иконки для `icon()`. */
  readonly sign: string;
  render(party: Party): HTMLElement;
}

/** Товар с числом; что не вывезти — красным «−» рядом. */
function good(g: Yield): HTMLElement {
  const said = `${word('good', g.good)}: выработают ${g.made}${g.stuck ? `, не вывезти ${g.stuck} — нет пути или мал уровень перевозки` : ''}`;
  return el('span', { className: 'lg', title: said, role: 'img', ariaLabel: said },
    figure('goods', g.good), el('b', { textContent: String(g.made) }), g.stuck > 0 && el('i', { className: 'bad', textContent: `−${g.stuck}` }));
}

/** Освоение: полоска «уровни / предел». */
function grown({ level, most }: Land): HTMLElement {
  const said = `освоено: ${level} из ${most}`;
  const bar = el('span', { className: 'lv' }, el('i'));
  (bar.firstChild as HTMLElement).style.width = `${most ? Math.round((level * 100) / most) : 0}%`;
  return el('span', { className: 'lgrow', title: said, role: 'img', ariaLabel: said }, bar, el('small', { textContent: `${level}/${most}` }));
}

function row(land: Land, look: (x: number, y: number) => void): HTMLElement {
  const name = el('span', { className: 'ln' }, land.capital && icon('capital'), el('span', { textContent: land.name }));
  const b = el('button', { type: 'button', className: 'lrow', title: `${land.name}: показать на карте`, disabled: !land.cell, onclick: () => land.cell && look(land.cell.x, land.cell.y) },
    name, el('span', { className: 'lgs' }, ...land.goods.map(good)), grown(land));
  return el('li', {}, b);
}

/** Итог: что приедет на склад за ход, что пропадёт и сколько трюмов. */
function total(haul: Haul): HTMLElement {
  const come = haul.goods.filter((f) => f.land + f.water > 0);
  const lose = haul.goods.filter((f) => f.lost > 0);
  const amt = (good: string, n: string, said: string, bad = false): HTMLElement =>
    el('span', { className: `lg${bad ? ' bad' : ''}`, title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: n }));
  const holds = `трюмы: перевозка займёт ${haul.used} из ${haul.holds}`;
  return el('div', { className: 'ltotal' },
    el('span', { className: 'lt', title: 'приедет на склад за ход: по суше и по воде' }, icon('town'), el('span', { className: 'lgs' },
      ...come.map((f) => amt(f.good, `+${f.land + f.water}`, `${word('good', f.good)}: приедет ${f.land + f.water} (по суше ${f.land}, по воде ${f.water})`)),
      !come.length && el('small', { textContent: 'ничего' }))),
    lose.length > 0 && el('span', { className: 'lt', title: 'выработано, но пропадёт: нет пути, мал уровень перевозки или не хватило трюмов' }, el('b', { className: 'bad', textContent: '−' }), el('span', { className: 'lgs' },
      ...lose.map((f) => amt(f.good, `−${f.lost}`, `${word('good', f.good)}: пропадёт ${f.lost}`, true)))),
    el('span', { className: `lt holds${haul.lost && haul.used >= haul.holds ? ' bad' : ''}`, title: holds, role: 'img', ariaLabel: holds }, icon('ship:merchant'), el('b', { textContent: `${haul.used}/${haul.holds}` })));
}

export function landsPage(look: (x: number, y: number) => void): BookPage {
  return {
    name: 'Земли',
    sign: 'terrain:M',
    render(party) {
      const seen = seenOf(party);
      const lands = landsOf(seen, party.me);
      return el('div', { className: 'bpage lands' }, total(haulOf(seen, party.me, haulPlan(seen, party.draft, party.me))), el('ul', { className: 'llist' }, ...lands.map((l) => row(l, look))));
    },
  };
}
