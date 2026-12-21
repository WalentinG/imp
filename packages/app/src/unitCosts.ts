// Цены работ отряда и сколько товара на них есть сейчас — в его панели. Не хватает — у товара знак того, кто даст; касание ведёт туда.
import type { Game } from '@imp/rules';
import type { Unit } from '@imp/rules/modules/civilians';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { amount, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { lacks, pricesOf, stuffOf, type Price, type Source, type Stuff } from './shortage.ts';
import { picture } from './tapMenu.ts';
import { workName } from './names.ts';
import { word } from './words.ts';

/** Значок того, кто даст товар, — как в складе «Хозяйства». */
const SIGN: Record<Exclude<Source, 'buy'>, string> = { make: 'Хозяйство', builder: 'builder', engineer: 'engineer', explorer: 'explorer' };
const HOW: Record<Exclude<Source, 'buy'>, string> = { make: 'сделать в «Хозяйстве»', builder: 'строитель поднимет клетку с сырьём', engineer: 'инженер проведёт дорогу к сырью', explorer: 'исследователь найдёт руду' };

/** Товар на складе; не хватает — кнопка к тому, кто даст, кроме рынка. */
function stuff({ good, have, source: from, coming }: Stuff, supply: (source: Source) => void): HTMLElement {
  // Торговли в панели отряда нет: рынок — свой экран. Не хватает товара — число красное, и всё.
  const source = from === 'buy' ? null : from;
  const short = !!from && !coming;
  const name = word('good', good);
  const said = `${titled(name)}: есть ${have}` + (source ? `. ${coming ? 'Будет к следующему ходу' : titled(HOW[source])}` : '');
  const parts = amount(good, have, short).childNodes;
  if (!source) return el('span', { className: 'have', title: said, role: 'img', ariaLabel: said }, ...parts);
  return el('button', { type: 'button', className: coming ? 'have need coming' : 'have need', title: said, ariaLabel: said, onclick: () => supply(source) }, ...parts, el('span', { className: 'who' }, icon(SIGN[source])));
}

/** Шапка столбца: значок работы и уровень. */
function head({ sign, label, cost, off }: Price): HTMLElement {
  const said = `${titled(workName(sign === 'improve' ? 'level' : sign))}${label ? ` ${label}` : ''}: ` + Object.entries(cost).map(([g, n]) => `${word('good', g)} ${n}`).join(', ');
  return el('span', { className: off ? 'work off' : 'work', title: off ? `${said}. Нужна наука` : said, role: 'img', ariaLabel: said }, picture(sign === 'town' ? 'town' : `sign:${sign}`), label ? el('i', { textContent: label }) : null);
}

/** Пусто — у отряда работ за материалы нет (исследователь, купец). */
export function unitCosts(seen: Game, draft: Draft, unit: Unit, supply: (source: Source) => void): HTMLElement | null {
  const prices = pricesOf(seen, unit);
  if (!prices.length) return null;
  const list = stuffOf(seen, draft, unit.power, prices);
  const stuck = lacks(seen, draft, unit);
  const say = stuck.length ? (stuck.every((l) => l.coming) ? 'будут через ход' : 'нет материалов') : '';
  // Таблица: строка — товар и сколько его есть, столбец — работа и её цена; чего на работу нет, то красное; не открытое наукой — бесцветное.
  const rows = list.flatMap((s) => [stuff(s, supply), ...prices.map(({ cost, off }) => {
    const n = cost[s.good];
    return el('b', { className: off ? 'price off' : n !== undefined && s.have < n ? 'price bad' : 'price', textContent: n === undefined ? '' : String(n) });
  })]);
  const table = el('div', { className: 'table', role: 'group', ariaLabel: 'Цены работ и склад' }, el('span', { className: 'corner', textContent: say || 'есть' }), ...prices.map(head), ...rows);
  table.style.setProperty('--n', String(prices.length));
  return el('div', { className: stuck.length ? 'costs stuck' : 'costs' }, table);
}
