// Казна табличкой: «Потрачено» и «Получено» с суммой и статьями значками, внизу — что в казне. Итог хода и лист «Конец хода».
import { el } from './dom.ts';
import { icon } from './icons.ts';
import { signOf } from './signView.ts';
import { total, type Coin } from './turnMoney.ts';

const sum = (n: number): string => n.toLocaleString('ru-RU');

/** Строка-статья: знак, имя и сумма. */
const item = ({ sign, text, n }: Coin): HTMLElement =>
  el('span', { className: 'coin', title: `${text}: ${sum(n)}` }, el('i', {}, signOf(sign)), el('span', { textContent: text }), el('b', { textContent: sum(n) }));

function block(title: string, coins: readonly Coin[], minus: boolean): HTMLElement | null {
  if (!coins.length) return null;
  return el('div', { className: `till-part ${minus ? 'out' : 'in'}` },
    el('div', { className: 'till-head' }, el('span', { textContent: title }), el('b', { textContent: `${minus ? '−' : '+'}${sum(total(coins))}` })),
    el('div', { className: 'coins' }, ...coins.map(item)));
}

/** `rest` — что будет в казне; `about` — сумма прикидочная (рынок, наука по плану). */
export function ledger(spent: readonly Coin[], got: readonly Coin[], rest: { text: string; n: number; about?: boolean }): HTMLElement {
  return el('div', { className: 'till' },
    block('Потрачено', spent, true),
    block('Получено', got, false),
    el('div', { className: `till-rest${rest.n < 0 ? ' owe' : ''}` }, icon('money'), el('span', { textContent: rest.text }), el('b', { textContent: `${rest.about ? '≈ ' : ''}${sum(rest.n)}` })));
}
