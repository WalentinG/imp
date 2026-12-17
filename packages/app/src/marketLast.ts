// «Рынок», прошлый ход: что куплено и продано — картинками, чего не вышло — бледными с причиной.
import type { TradeGood } from '@imp/rules/content';
import type { Cut, Deal } from '@imp/rules/modules/trade';
import { el } from './dom.ts';
import { figure } from './economyParts.ts';
import { signed } from './marketCard.ts';
import type { Party } from './party.ts';
import { word } from './words.ts';

const CUT: Readonly<Record<Cut['reason'], string>> = { stock: 'не было на складе', holds: 'не хватило трюмов', money: 'не хватило денег', market: 'не нашлось пары' };

const lot = (good: string, text: string, said: string, className = ''): HTMLElement =>
  el('span', { className: `lot ${className}`, title: said, role: 'img', ariaLabel: said }, figure('goods', good), el('b', { textContent: text }));

export function lastTrades({ events, me }: Party): HTMLElement | null {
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
  const reasons = [...new Set(cuts.map((c) => c.reason))];
  if (!done.size && !cuts.length) return null;
  return el('section', { className: 'last' },
    el('h3', { textContent: 'Прошлый ход' }),
    done.size > 0 && el('div', { className: 'lots' }, ...[...done].map(([good, { n, money }]) => lot(good, signed(n), `${n > 0 ? 'куплено' : 'продано'}: ${word('good', good)} ${Math.abs(n)}, деньги ${signed(money)}`, n > 0 ? 'buy' : 'sell'))),
    ...reasons.map((reason) => el('div', { className: 'lots cut' }, ...cuts.filter((c) => c.reason === reason).map((c) => lot(c.good, `${c.count}/${c.planned}`, `${c.side === 'bid' ? 'купить' : 'продать'} ${word('good', c.good)}: ${c.count} из ${c.planned}`)), el('span', { textContent: CUT[reason] }))));
}
