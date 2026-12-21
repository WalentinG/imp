// Окно «Еда»: сколько привезут и сколько съедят в этот ход, итог запаса, склад по видам еды, кто ест и что было в прошлый ход.
// Открывает касание поля «Еда» в «Хозяйстве». Числа — `foodBudget.ts`; решает всё равно движок.
import { el } from './dom.ts';
import { seenOf } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { EATERS, foodBudget, foodPast, type Eater } from './foodBudget.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

const WHO: Readonly<Record<Eater, { name: string; pic: () => HTMLElement | null }>> = {
  workers: { name: 'рабочие', pic: () => figure('workers', 'peasant') },
  ships: { name: 'корабли', pic: () => icon('ship:merchant') },
  regiments: { name: 'полки', pic: () => icon('arm:lineInfantry') },
};

/** «3 хода»: число и слово в нужном падеже. */
const turns = (n: number): string => {
  const [ten, one] = [n % 100, n % 10];
  return `${n} ${ten >= 11 && ten <= 14 ? 'ходов' : one === 1 ? 'ход' : one >= 2 && one <= 4 ? 'хода' : 'ходов'}`;
};

export function foodWindow(party: Party): HTMLElement {
  const seen = seenOf(party);
  const budget = foodBudget(seen, party.draft, party.me);
  const past = foodPast(party.events, party.me);
  const close = (): void => root.remove();
  const shut = el('button', { type: 'button', className: 'tree-close', title: 'Закрыть', ariaLabel: 'Закрыть', textContent: '×', onclick: close });

  const grows = budget.net >= 0;
  const verdict = grows
    ? `${budget.net > 0 ? `запас растёт на ${budget.net}` : 'запас не меняется'}`
    : budget.lasts === 0 ? 'еды не хватит уже в этот ход' : `запас тает, хватит на ${turns(budget.lasts!)}`;
  const tile = (label: string, n: string, mood = ''): HTMLElement =>
    el('div', { className: `ft${mood && ` ${mood}`}` }, el('small', { textContent: label }), el('b', { textContent: n }));
  const sums = el('div', { className: 'fsum', role: 'group', ariaLabel: `за ход: привезут ${budget.coming}, съедят ${budget.coming - budget.net}; ${verdict}` },
    tile('привезут', String(budget.coming)),
    el('span', { className: 'fop', textContent: '−' }),
    tile('съедят', String(budget.coming - budget.net)),
    el('span', { className: 'fop', textContent: '=' }),
    tile('за ход', budget.net > 0 ? `+${budget.net}` : budget.net < 0 ? `−${-budget.net}` : '0', grows ? 'good' : 'bad'));

  const head = el('tr', {}, el('th'), el('th', { textContent: 'склад' }), el('th', { textContent: 'привезут' }), el('th', { textContent: 'съедят' }), el('th', { textContent: 'останется' }));
  const rows = budget.rows.map((r) => el('tr', { title: `${titled(word('good', r.good))}: на складе ${r.stock}, привезут ${r.coming}, съедят ${r.eaten}, останется ${r.left}` },
    el('td', {}, figure('goods', r.good)),
    el('td', { textContent: String(r.stock) }),
    el('td', { className: r.coming ? 'good' : 'none', textContent: r.coming ? `+${r.coming}` : '0' }),
    el('td', { className: r.eaten ? '' : 'none', textContent: r.eaten ? `−${r.eaten}` : '0' }),
    el('td', { className: 'fl', textContent: String(r.left) })));

  const eater = (who: Eater): HTMLElement => {
    const n = budget.mouths[who];
    const hungry = budget.hungry[who];
    const said = `${WHO[who].name}: ${n}${hungry ? `, не хватит ${hungry}` : ''}`;
    return el('div', { className: `fe${n ? '' : ' zero'}${hungry ? ' bad' : ''}`, role: 'img', title: said, ariaLabel: said },
      WHO[who].pic(), el('b', { textContent: String(n) }), el('small', { textContent: WHO[who].name }));
  };
  const civil = el('div', { className: 'fe zero', role: 'img', title: 'строители, инженеры и другие гражданские не едят', ariaLabel: 'гражданские не едят' },
    icon('builder'), el('b', { textContent: '0' }), el('small', { textContent: 'гражданские' }));

  const ate = past.eaten.workers + past.eaten.ships + past.eaten.regiments;
  const pastLine = ate || past.died || past.hungryShips || past.hungryRegiments
    ? el('p', { className: 'fpast' }, `Прошлый ход: съели ${ate}`,
      past.died > 0 && el('b', { className: 'bad', textContent: `, умерло от голода ${past.died}` }),
      past.hungryShips > 0 && el('b', { className: 'bad', textContent: `, голодали корабли: ${past.hungryShips}` }),
      past.hungryRegiments > 0 && el('b', { className: 'bad', textContent: `, голодали полки: ${past.hungryRegiments}` }))
    : null;

  const sheet = el('div', { className: 'sheet food', role: 'dialog', ariaModal: 'true', ariaLabel: 'Еда' },
    el('h3', { textContent: 'Еда' }),
    shut,
    sums,
    el('p', { className: `fverdict ${grows ? 'good' : 'bad'}`, textContent: verdict }),
    el('table', { className: 'ftab' }, el('thead', {}, head), el('tbody', {}, ...rows)),
    el('h4', { textContent: 'Кто ест — по одной еде за ход' }),
    el('div', { className: 'featers' }, ...EATERS.map(eater), civil),
    pastLine);
  const root = el('div', { className: 'tree-veil', onclick: (event: MouseEvent) => event.target === root && close() }, sheet);
  root.onkeydown = (event) => event.key === 'Escape' && close();
  queueMicrotask(() => shut.focus());
  return root;
}
