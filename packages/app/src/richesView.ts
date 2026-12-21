// Раздел «Богатство» на листе «Конец хода» и в «Итоге хода»: строка на богатство — картинка, сколько, по чём и деньги; внизу итог.
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { icon } from './icons.ts';
import type { RichesSum } from './riches.ts';
import { word } from './words.ts';

const sum = (n: number): string => n.toLocaleString('ru-RU');
const cash = (n: number, minus = false): HTMLElement =>
  el('span', { className: `rcash${minus ? ' minus' : ''}` }, icon('money'), el('b', { textContent: `${minus ? '−' : '+'}${sum(n)}` }));

/** `planned` — до хода: «не доедет», после — «пропало». Ничего не приедет — число бледное, вместо денег — потеря. */
export function richesView(r: RichesSum, planned: boolean): HTMLElement {
  const gone = planned ? 'не доедет' : 'пропало';
  const rows = r.rows.map(({ good, n, price, money, lost }) =>
    el('div', { className: `rrow${n ? '' : ' none'}`, title: `${word('good', good)}: ${n} × ${price} = ${sum(money)}${lost ? `; ${gone} ${lost}` : ''}` },
      figure('goods', good),
      el('span', { className: 'rname' }, el('b', { textContent: String(n) }), el('small', { textContent: `${word('good', good)} · по ${price}` })),
      el('span', { className: 'rlost', textContent: lost > 0 ? `−${lost} ${gone}` : '' }),
      money > 0 ? cash(money) : cash(lost * price, true)));
  const total = (text: string, coin: HTMLElement): HTMLElement => el('div', { className: 'rtotal' }, el('span', { textContent: text }), coin);
  return el('div', { className: 'riches' }, ...rows,
    r.rows.length > 1 && r.money > 0 && total(planned ? 'Даст казне' : 'Дало казне', cash(r.money)),
    r.lostMoney > 0 && (r.rows.length > 1 || r.money > 0) && total(gone[0]!.toUpperCase() + gone.slice(1), cash(r.lostMoney, true)));
}

/** Числа для строки сводки: богатства картинками и деньги. */
export const richesNumbers = (r: RichesSum): HTMLElement[] => [
  ...r.rows.filter((row) => row.n > 0).map(({ good, n }) => el('span', { className: 'amt' }, figure('goods', good), el('b', { textContent: String(n) }))),
  r.money > 0 ? el('span', { className: 'amt gain' }, icon('money'), el('b', { textContent: `+${sum(r.money)}` })) : null,
].filter((x): x is HTMLElement => !!x);
