// Раздел «Земли» «Книги» (в оригинале Terrain Book, F9): сверху перевозка хода целиком, ниже таблица своих областей —
// что даёт, что не вывезти и почему (нет пути — «Инженер проведёт ›», мал уровень перевозки), освоение. Касание имени — карта на её городе.
import { button, el } from './dom.ts';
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
  count?(party: Party): number;
  render(party: Party): HTMLElement;
}
export interface LandActions {
  look(x: number, y: number): void;
  /** Выбрать на карте свой отряд этого вида. */
  call(kind: string): void;
}

const amt = (good: string, n: string, said: string, bad = false): HTMLElement =>
  el('span', { className: `lg${bad ? ' bad' : ''}`, title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: n }));

/** Что даёт: товар с числом. */
const gives = (land: Land): HTMLElement =>
  el('span', { className: 'lgs' }, ...(land.goods.length ? land.goods.map((g) => amt(g.good, String(g.made), `${word('good', g.good)}: выработают ${g.made}`)) : [el('small', { className: 'soft', textContent: 'ничего: клетки на ур. 0' })]));

/** Не вывезти: по товару, с причиной; нет пути — инженер. */
function stuck(land: Land, act: LandActions): HTMLElement {
  const lost = land.goods.filter((g) => g.stuck > 0);
  if (!lost.length) return el('small', { className: 'ok', textContent: land.goods.length ? 'всё доезжает' : '—' });
  const line = (g: Yield): HTMLElement[] => [
    ...(g.roadless ? [amt(g.good, `−${g.roadless}`, `${word('good', g.good)}: нет пути до столицы или порта`, true), el('small', { className: 'bad', textContent: 'нет дороги до столицы и порта' })] : []),
    ...(g.stuck > g.roadless ? [amt(g.good, `−${g.stuck - g.roadless}`, `${word('good', g.good)}: мал уровень перевозки`, true), el('small', { className: 'bad', textContent: 'мал уровень дороги' })] : []),
  ];
  const road = lost.some((g) => g.roadless > 0) ? button('Инженер проведёт ›', () => act.call('engineer'), 'bk-map') : null;
  return el('span', { className: 'lstuck' }, ...lost.flatMap(line), road);
}

/** Освоение: полоска, «уровни / предел» и доля. */
function grown({ level, most }: Land): HTMLElement {
  const share = most ? Math.round((level * 100) / most) : 0;
  const bar = el('span', { className: 'lv' }, el('i'));
  (bar.firstChild as HTMLElement).style.width = `${share}%`;
  return el('span', { className: 'lgrow', title: `освоено: ${level} из ${most}` }, el('span', {}, bar, el('b', { textContent: `${level} / ${most}` })), el('small', { textContent: `${share}% · уровней у клеток с товаром` }));
}

function row(land: Land, act: LandActions): HTMLElement {
  const look = button('', () => land.cell && act.look(land.cell.x, land.cell.y), 'ln');
  look.title = look.ariaLabel = `${land.name}: показать на карте`;
  look.disabled = !land.cell;
  look.append(icon(land.capital ? 'capital' : 'town') ?? '', el('b', { textContent: land.name }), el('small', { textContent: land.capital ? 'столица · на карте ›' : 'город · на карте ›' }));
  return el('div', { className: 'lrow' }, look, gives(land), stuck(land, act), grown(land));
}

/** Итог: что приедет на склад за ход, что пропадёт и сколько трюмов. */
function total(haul: Haul): HTMLElement {
  const come = haul.goods.filter((f) => f.land + f.water > 0);
  const lose = haul.goods.filter((f) => f.lost > 0);
  const holds = `трюмы: перевозка займёт ${haul.used} из ${haul.holds}`;
  return el('div', { className: 'ltotal bk-band' },
    el('span', { className: 'lt', title: 'приедет на склад за ход: по суше и по воде' }, icon('town'), el('small', { textContent: 'приедет на склад за ход' }), el('span', { className: 'lgs' },
      ...come.map((f) => amt(f.good, `+${f.land + f.water}`, `${word('good', f.good)}: приедет ${f.land + f.water} (по суше ${f.land}, по воде ${f.water})`)),
      !come.length && el('small', { textContent: 'ничего' }))),
    el('span', { className: 'lt', title: 'выработано, но пропадёт: нет пути, мал уровень перевозки или не хватило трюмов' }, el('small', { textContent: 'пропадёт:' }), el('span', { className: 'lgs' },
      ...lose.map((f) => amt(f.good, `−${f.lost}`, `${word('good', f.good)}: пропадёт ${f.lost}`, true)), !lose.length && el('small', { textContent: 'ничего' }))),
    el('span', { className: `lt holds${haul.lost && haul.used >= haul.holds ? ' bad' : ''}`, title: holds, role: 'img', ariaLabel: holds }, icon('ship:merchant'), el('b', { textContent: `трюмы ${haul.used} / ${haul.holds}` })));
}

export function landsPage(act: LandActions): BookPage {
  return {
    name: 'Земли',
    sign: 'terrain:M',
    count: (party) => landsOf(seenOf(party), party.me).length,
    render(party) {
      const seen = seenOf(party);
      const lands = landsOf(seen, party.me);
      const heads = el('div', { className: 'lrow lhead' }, ...['Область', 'Даёт за ход', 'Не вывезти и почему', 'Освоение'].map((t) => el('small', { textContent: t })));
      return el('div', { className: 'bpage lands' }, total(haulOf(seen, party.me, haulPlan(seen, party.draft, party.me))), el('div', { className: 'ltable' }, heads, ...lands.map((l) => row(l, act))));
    },
  };
}
