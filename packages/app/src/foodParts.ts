// Части окна «Еда»: цветная карточка еды, едоки фигурами, песочные часы с полосой запаса, области и роскошь. Числа приходят готовыми.
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import type { FoodBudget } from './foodBudget.ts';
import type { FoodLand, Luxury } from './foodLands.ts';
import { word } from './words.ts';

/** «3 хода»: число и слово в нужном падеже. */
export const turns = (n: number): string => {
  const [ten, one] = [n % 100, n % 10];
  return `${n} ${ten >= 11 && ten <= 14 ? 'ходов' : one === 1 ? 'ход' : one >= 2 && one <= 4 ? 'хода' : 'ходов'}`;
};
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Карточка одной еды: склад крупно, привезут, съедят, останется; `first` — её возьмут первой (Е2). */
export function foodCard(r: FoodBudget['rows'][number], first: boolean): HTMLElement {
  const name = titled(word('good', r.good));
  const said = `${name}: на складе ${r.stock}, привезут ${r.coming}, съедят ${r.eaten}, останется ${r.left}${first ? '; едят сперва' : ''}`;
  const cell = (label: string, n: string, mood: string): HTMLElement => el('span', { className: `fc-n ${mood}` }, el('small', { textContent: label }), el('b', { textContent: n }));
  return el('div', { className: `fcard ${r.good}${r.stock + r.coming ? '' : ' none'}`, role: 'group', title: said, ariaLabel: said },
    figure('goods', r.good),
    el('div', { className: 'fc-main' },
      el('span', { className: 'fc-name' }, name, first && el('i', { className: 'fc-first', textContent: 'едят сперва' })),
      el('small', { textContent: 'на складе' }),
      el('b', { className: 'fc-stock', textContent: String(r.stock) })),
    el('div', { className: 'fc-side' },
      cell('привезут', r.coming ? `+${r.coming}` : '0', r.coming ? 'good' : 'none'),
      cell('съедят', r.eaten ? `−${r.eaten}` : '0', r.eaten ? 'bad' : 'none'),
      cell('останется', String(r.left), '')));
}

/** Группа едоков: до шести фигур, дальше «+n»; нет — бледная фигура. */
export function eaters(name: string, pics: readonly HTMLElement[], empty: () => HTMLElement | null, hungry: number, rule: string): HTMLElement {
  const n = pics.length;
  const said = `${name}: ${n}${hungry ? `, не хватит ${hungry}` : ''} — ${rule}`;
  return el('div', { className: `fwho${n ? '' : ' zero'}${hungry ? ' bad' : ''}`, role: 'img', title: said, ariaLabel: said },
    el('span', { className: 'fw-pics' }, ...(n ? pics.slice(0, 6) : [empty()]), n > 6 && el('b', { className: 'fw-more', textContent: `+${n - 6}` })),
    el('small', {}, el('b', { textContent: String(n) }), ` ${name}`, hungry ? el('em', { textContent: ` · голодны ${hungry}` }) : ''));
}

const GLASS = '<svg viewBox="0 0 64 92" aria-hidden="true"><rect x="4" y="2" width="56" height="8" rx="3" fill="#8a6420"/><rect x="4" y="82" width="56" height="8" rx="3" fill="#8a6420"/><path d="M12 10C12 34 30 40 30 46C30 52 12 58 12 82L52 82C52 58 34 52 34 46C34 40 52 34 52 10Z" fill="#fffaf0" stroke="#b8892f" stroke-width="2.5"/><path class="sand-top" d="M18 20L46 20C44 32 34 38 32 44C30 38 20 32 18 20Z"/><path class="sand-low" d="M14 80C16 68 26 64 32 62C38 64 48 68 50 80Z"/><line class="sand-run" x1="32" y1="46" x2="32" y2="62" stroke-width="2"/></svg>';

/** Песочные часы и полоса: квадрат — единица еды на складе; красные — что уйдёт за ход, зелёные — что прибудет. Больше 30 — квадрат за несколько. */
export function hourglass(b: FoodBudget): HTMLElement {
  const stock = b.rows.reduce((n, r) => n + r.stock, 0);
  const need = b.mouths.workers + b.mouths.ships + b.mouths.regiments;
  const grows = b.net >= 0;
  const big = grows ? (b.net > 0 ? `+${b.net} за ход` : 'хватает') : b.lasts === 0 ? 'не хватит' : `≈ ${turns(b.lasts!)}`;
  const glass = el('span', { className: `fglass${grows ? ' good' : b.lasts === 0 ? ' bad' : ''}` });
  glass.innerHTML = GLASS;
  const step = Math.max(1, Math.ceil((stock + Math.max(0, b.net)) / 30));
  const full = Math.ceil(stock / step);
  const gone = grows ? 0 : Math.min(full, Math.ceil(-b.net / step));
  const extra = grows ? Math.ceil(b.net / step) : 0;
  const bar = el('div', { className: 'fbar', ariaHidden: 'true' },
    ...Array.from({ length: full + extra }, (_, i) => el('i', { className: i >= full ? 'add' : i >= full - gone ? 'go' : '' })));
  const without = need ? Math.floor(stock / need) : null;
  return el('div', { className: 'fbox flast' },
    el('div', { className: 'fl-top' }, glass,
      el('div', {}, el('h4', { textContent: grows ? 'Запас' : 'Хватит' }), el('b', { className: `fl-big ${grows ? 'good' : 'bad'}`, textContent: big }),
        el('small', { textContent: `привезут ${b.coming}, съедят ${need}: ${signed(b.net)} за ход` }))),
    bar,
    el('div', { className: 'fl-foot' }, el('small', { textContent: `на складе ${stock}${step > 1 ? ` · квадрат — ${step}` : ''}` }),
      without !== null && el('small', { textContent: `без подвоза — ${turns(without)}` })));
}

/** Область: имя и еда, что с неё довезут; чего не довезти — красным. Касание — на карту. */
export function landChip(land: FoodLand, look: (x: number, y: number) => void): HTMLElement {
  const said = `${land.name}: ${land.goods.map((g) => `${word('good', g.good)} ${g.made - g.stuck}${g.stuck ? `, не довезти ${g.stuck}` : ''}`).join('; ')}`;
  const chip = el('button', { type: 'button', className: `fland${land.capital ? ' cap' : ''}`, title: `${said}. Коснитесь — на карту`, ariaLabel: said },
    el('b', { textContent: land.name }),
    ...land.goods.map((g) => el('span', { className: 'fl-g' }, figure('goods', g.good), el('b', { textContent: `+${g.made - g.stuck}` }), g.stuck > 0 && el('em', { textContent: `−${g.stuck}` }))));
  chip.onclick = () => land.cell && look(land.cell.x, land.cell.y);
  return chip;
}

/** Роскошь уровня: рабочий → его роскошь, сколько нужно и сколько есть. */
export function luxuryRow(l: Luxury): HTMLElement {
  const said = `${word('worker', l.level)}: ${l.need}, нужно ${word('good', l.good)} ${l.need}, есть ${l.have}`;
  return el('div', { className: `flux${l.need ? '' : ' zero'}${l.need > l.have ? ' bad' : ''}`, role: 'img', title: said, ariaLabel: said },
    el('span', { className: 'fx-pics' }, figure('workers', l.level), el('span', { className: 'fx-arrow', textContent: '→' }), figure('goods', l.good)),
    el('small', { textContent: `${word('worker', l.level)} · ${word('good', l.good)}` }),
    el('b', { textContent: `нужно ${l.need} · есть ${l.have}` }));
}
