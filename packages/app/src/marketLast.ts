// «Рынок», прошлый ход: сделки с деньгами и чего не вышло с причиной — вместо ведомости, на том же листе.
import type { TradeGood } from '@imp/rules/content';
import type { Cut, Deal } from '@imp/rules/modules/trade';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { goodName, signed } from './marketRow.ts';
import type { Party } from './party.ts';
import { heading } from './shellParts.ts';

const CUT: Readonly<Record<Cut['reason'], string>> = { stock: 'не было на складе', holds: 'не хватило трюмов', money: 'не хватило денег', market: 'не нашлось пары' };

const line = (good: string, note: string, side: string, ...right: (string | HTMLElement)[]): HTMLElement =>
  el('div', { className: `mk-row ${side}` }, figure('goods', good), el('span', { className: 'mk-name' }, el('b', { textContent: goodName(good) }), el('small', { textContent: note })), ...right);
const column = (title: string, rows: readonly HTMLElement[], none: string): HTMLElement =>
  el('div', { className: 'mk-col' }, heading(title), ...(rows.length ? rows : [el('p', { className: 'mk-none', textContent: none })]));

/** Было ли что показать: своя сделка или несбывшаяся заявка. */
export const tradedLast = ({ events, me }: Party): boolean =>
  events.some(({ type, data }) => (type === 'trade/deal' && [(data as Deal).buyer, (data as Deal).seller].includes(me)) || (type === 'trade/cut' && (data as Cut).power === me));

export function lastTrades({ events, me }: Party): HTMLElement {
  const done = new Map<TradeGood, { n: number; money: number }>();
  for (const { type, data } of events) {
    if (type !== 'trade/deal') continue;
    const { buyer, seller, good, count, price } = data as Deal;
    const side = buyer === me ? 1 : seller === me ? -1 : 0;
    if (!side) continue;
    const was = done.get(good as TradeGood) ?? { n: 0, money: 0 };
    done.set(good as TradeGood, { n: was.n + side * count, money: was.money - side * count * price });
  }
  const cuts = events.filter((e) => e.type === 'trade/cut').map((e) => e.data as Cut).filter((c) => c.power === me);
  return el('div', { className: 'mk-two' },
    column('Сделки', [...done].map(([good, { n, money }]) => line(good, `${n > 0 ? 'куплено' : 'продано'} ${Math.abs(n)}`, n > 0 ? 'buy' : 'sell', el('b', { className: 'mk-sum', textContent: signed(money) }))), 'Ничего не куплено и не продано'),
    column('Не вышло', cuts.map((c) => line(c.good, CUT[c.reason], '', el('span', { className: 'mk-sum' }, `${c.side === 'bid' ? 'куплено' : 'продано'} `, el('b', { textContent: String(c.count) }), ` из ${c.planned}`))), 'Все заявки сбылись'));
}
