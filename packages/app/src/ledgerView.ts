// Карточки «Склад за ход» и «Кто сколько съел» во вкладке «Хозяйство» итога хода и короткий «Склад» в сводке (`stockCard`). Числа — `turnLedger.ts` и `foodPast`.
// На ПК склад — таблица; на телефоне строка товара складывается в «было → стало» и подписанные числа (`report.css`).
import { el } from './dom.ts';
import { figure, titled } from './economyParts.ts';
import { EATERS, type Eater, type FoodPast } from './foodBudget.ts';
import { wares } from './freightView.ts';
import { icon } from './icons.ts';
import { INCOME, type Ledger, type LedgerRow, type Way } from './turnLedger.ts';
import type { Section } from './turnParts.ts';
import { word } from './words.ts';

const HEAD: Readonly<Record<Way, { text: string; hint: string; part: Section }>> = {
  hauled: { text: 'привезли', hint: 'с клеток на склад', part: 'haul' },
  bought: { text: 'купили', hint: 'на рынке', part: 'market' },
  made: { text: 'сделали', hint: 'в мастерских', part: 'production' },
  prize: { text: 'добыли', hint: 'перехватили в море', part: 'haul' },
  used: { text: 'в мастер\u00adские', hint: 'ушло на изготовление', part: 'production' },
  built: { text: 'стройка, найм', hint: 'работы, отряды, рабочие, полки и корабли', part: 'works' },
  eaten: { text: 'съели', hint: 'рабочие, корабли и полки', part: 'production' },
  sold: { text: 'продали', hint: 'на рынке', part: 'market' },
};
const plain = (text: string): string => text.replaceAll('\u00ad', '');

/** `open` — вкладка с подробностями, если она есть: заголовок столбца ведёт в неё; `lost` — что выработано, но не доехало. */
export function ledgerCard(ledger: Ledger, open: (id: Section) => (() => void) | null, lost: Readonly<Record<string, number | undefined>> = {}): HTMLElement | null {
  if (!ledger.rows.length && !ledger.still.length) return null;
  const side = (way: Way): string => (INCOME.has(way) ? 'in' : 'out');
  const head = (way: Way): HTMLElement => {
    const { text, hint, part } = HEAD[way];
    const go = open(part);
    return el('th', { className: side(way), title: `${titled(plain(text))}: ${hint}`, scope: 'col' }, go ? el('button', { type: 'button', textContent: text, onclick: go }) : text);
  };
  const row = ({ good, was, now, by }: LedgerRow): HTMLElement => {
    const said = titled(word('good', good));
    return el('tr', { title: `${said}: было ${was}, стало ${now}` },
      el('th', { scope: 'row' }, figure('goods', good), el('span', { textContent: said })),
      el('td', { className: 'lwas', textContent: String(was) }),
      ...ledger.ways.map((way) => {
        const n = by[way];
        const cell = el('td', { className: `${side(way)}${n ? '' : ' nil'}`, textContent: n ? `${INCOME.has(way) ? '+' : '−'}${n}` : '' });
        cell.dataset.l = plain(HEAD[way].text);
        return cell;
      }),
      el('td', { className: `lnow${now > was ? ' up' : now < was ? ' down' : ''}`, textContent: String(now) }));
  };
  const gone = Object.values(lost).some(Boolean);
  const haul = open('haul');
  return el('section', { className: 'rcard rledger' },
    el('h4', {}, figure('goods', 'lumber'), el('span', { textContent: 'Склад за ход' })),
    ledger.rows.length ? el('table', {},
      el('thead', {}, el('tr', {}, el('th'), el('th', { textContent: 'было', scope: 'col' }), ...ledger.ways.map(head), el('th', { textContent: 'стало', scope: 'col' }))),
      el('tbody', {}, ...ledger.rows.map(row))) : null,
    ledger.still.length > 0 && el('div', { className: 'lstill' }, el('small', { textContent: 'без перемен' }), wares(Object.fromEntries(ledger.still.map((s) => [s.good, s.n])))),
    gone && el('button', { type: 'button', className: 'lgone', disabled: !haul, onclick: () => haul?.() }, el('small', { textContent: 'не доехало' }), wares(lost, true), haul && el('em', { textContent: '›' })));
}

/** Сколько перемен показать в «Сводке». */
const FEW = 8;
/** «Сводка»: только товары, которых стало больше или меньше, крупные перемены первыми; касание — вся таблица в «Хозяйстве». */
export function stockCard({ rows }: Ledger, open: () => void): HTMLElement | null {
  const moved = rows.filter((r) => r.now !== r.was).sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was));
  if (!rows.length) return null;
  return el('button', { type: 'button', className: 'rcard rstock', title: 'Весь склад за ход', onclick: open },
    el('span', { className: 'rshead' }, figure('goods', 'lumber'), el('b', { textContent: 'Склад' }), el('em', { textContent: 'весь ›' })),
    el('span', { className: 'rsgoods' }, ...moved.slice(0, FEW).map(({ good, was, now }) => el('span', { className: `rsg ${now > was ? 'up' : 'down'}`, title: `${titled(word('good', good))}: было ${was}, стало ${now}` },
      figure('goods', good), el('b', { textContent: `${now > was ? '+' : '−'}${Math.abs(now - was)}` }), el('small', { textContent: now ? String(now) : 'кончилось' }))),
      moved.length > FEW && el('small', { textContent: `ещё ${moved.length - FEW}` }), !moved.length && el('small', { textContent: 'сколько пришло, столько ушло' })));
}

/** Голод или болезни: тогда еда важна и в «Сводке». */
export const starved = (past: FoodPast): boolean => !!(past.died || past.sick || past.hungryShips || past.hungryRegiments);

const WHO: Readonly<Record<Eater, { text: string; art: () => HTMLElement | null }>> = {
  workers: { text: 'рабочие', art: () => figure('workers', 'peasant') },
  ships: { text: 'корабли', art: () => icon('ship:merchant') },
  regiments: { text: 'полки', art: () => icon('arm:lineInfantry') },
};

/** Кто сколько съел и чего; голод и болезни — красным. */
export function mealsCard(past: FoodPast): HTMLElement | null {
  const trouble: Readonly<Record<Eater, string>> = {
    workers: [past.died && `умерло от голода ${past.died}`, past.sick && `больны без роскоши ${past.sick}`].filter(Boolean).join(', '),
    ships: past.hungryShips ? `голодали ${past.hungryShips}` : '',
    regiments: past.hungryRegiments ? `голодали ${past.hungryRegiments}` : '',
  };
  const shown = EATERS.filter((who) => past.eaten[who] || trouble[who]);
  if (!shown.length) return null;
  const all = EATERS.reduce((n, who) => n + past.eaten[who], 0);
  return el('section', { className: 'rcard rmeals' },
    el('h4', {}, figure('goods', 'grain'), el('span', { textContent: 'Кто сколько съел' }), el('small', { textContent: `всего еды ${all}` })),
    el('div', { className: 'lmeals' }, ...shown.map((who) => el('div', { className: `lmeal${trouble[who] ? ' bad' : ''}` },
      el('i', {}, WHO[who].art()), el('span', {}, `${titled(WHO[who].text)} — `, el('b', { textContent: String(past.eaten[who]) })), wares(past.meals[who]), trouble[who] && el('em', { textContent: trouble[who] })))));
}
