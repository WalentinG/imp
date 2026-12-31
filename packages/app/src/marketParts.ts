// Поля «Рынка» вокруг ведомости: трюмы, заявки и деньги на полотне, свитки «Мало» и «Дорого», таблички «Продаём» и «Покупаем». Вид — market.css.
import type { Game } from '@imp/rules';
import type { TradeGood } from '@imp/rules/content';
import { TECHNOLOGY, bidLimit, type TechnologyState } from '@imp/rules/modules/technology';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { figure } from './economyParts.ts';
import { holdSplitOf } from './holdSplit.ts';
import { icon } from './icons.ts';
import { dear, lacking } from './marketHints.ts';
import { goodName, signed } from './marketRow.ts';
import { salesIncome } from './quickSale.ts';
import type { Part } from './shell.ts';
import { fact, named } from './shellParts.ts';
import { bidsCost, heldLots, trade, tradePlanOf } from './tradeOrders.ts';

/** Занято из скольких, с подписью; на телефоне подписи нет. */
const amount = (sign: string, n: number, of: number, caption: string): readonly Part[] =>
  [icon(sign), el('b', { className: n >= of ? 'full' : '' }, String(n), el('small', { textContent: ` из ${of}` })), el('small', { className: 'sh-pc', textContent: caption })];

/** Полотно: трюмы рынка (касание — экран «Перевозка»), заявки, деньги плана по нынешним ценам. */
export function counters(seen: Game, draft: Draft, me: string, haul: () => void): HTMLElement[] {
  const [plan, split] = [tradePlanOf(seen, draft, me), holdSplitOf(seen, draft, me)];
  const [busy, bids, most] = [heldLots(seen, draft, me), Object.keys(plan.bids).length, bidLimit(seen.state.modules[TECHNOLOGY] as TechnologyState, me)];
  const net = salesIncome(seen, draft, me) - bidsCost(seen, draft, me);
  const why = split.holds ? (split.used ? `ещё ${split.used} занято перевозкой` : 'перевозка их не занимает') : split.away ? 'корабли в море' : 'кораблей нет';
  const holds = button('', haul, 'mk-count sh-bare');
  holds.append(...(amount('ship:merchant', busy, split.market, split.market || !split.holds ? 'трюмов занято' : 'трюмы у перевозки') as HTMLElement[]));
  return [
    named(holds, `Трюмы рынка: ${busy} из ${split.market}, ${why}`),
    named(el('span', { className: 'mk-count' }, ...amount('Рынок', bids, most, 'заявок купить')), `Купить можно не больше ${most} товаров за ход`),
    // На ПК те же деньги стоят в табличках «Продаём» и «Покупаем».
    named(el('span', { className: 'mk-count sh-ph' }, icon('money'), el('b', { textContent: signed(net) })), `Продажи минус покупки: ${signed(net)}`),
  ];
}

/** Свиток подсказок: до трёх товаров, касание показывает строку товара. */
function hints(title: string, rows: readonly { good: TradeGood; n: string; said: string }[], none: string, look: (good: TradeGood) => void): Part[] {
  return [el('h3', { className: 'mk-title', textContent: title }),
    ...rows.slice(0, 3).map(({ good, n, said }) => {
      const b = button('', () => look(good), 'sh-bare mk-hint');
      b.append(fact(figure('goods', good), n || goodName(good), n ? goodName(good) : ''));
      return named(b, said);
    }),
    !rows.length && el('p', { className: 'mk-none', textContent: none })];
}

export const scarce = (seen: Game, draft: Draft, me: string, look: (good: TradeGood) => void): Part[] =>
  hints('Мало', lacking(seen, draft, me).map(({ good, have, need, use }) => ({ good, n: `${have} из ${need}`, said: `${goodName(good)}: на «${use}» нужно ${need}` })), 'Всего хватает', look);

export const costly = (seen: Game, draft: Draft, me: string, look: (good: TradeGood) => void): Part[] =>
  hints('Дорого', dear(seen, draft, me).map(({ good, price, left }) => ({ good, n: '', said: `${goodName(good)}: можно продать ${left} за ${left * price}` })), 'Сейчас придержите', look);

/** Табличка плана: товары с числом, крупные деньги первыми, и сумма. */
export function planTag(seen: Game, draft: Draft, me: string, side: 'bids' | 'offers'): Part[] {
  const prices = trade(seen).prices as Readonly<Record<string, number>>;
  const sell = side === 'offers';
  const shelf = shelfOf(seen, me) as Readonly<Record<string, number>>;
  // Продать можно только то, что есть: план держится с прошлых ходов, склад мог убыть.
  const lots = Object.entries(tradePlanOf(seen, draft, me)[side]).map(([good, asked = 0]) => ({ good, n: sell ? Math.min(asked, shelf[good] ?? 0) : asked }))
    .filter(({ n }) => n > 0).map((lot) => ({ ...lot, sum: lot.n * (prices[lot.good] ?? 0) })).sort((a, b) => b.sum - a.sum);
  const total = lots.reduce((sum, lot) => sum + lot.sum, 0);
  const title = el('h3', { textContent: sell ? 'Продаём' : 'Покупаем' });
  if (!lots.length) return [title, el('span', { className: 'mk-calm', textContent: sell ? 'ничего, нажмите −' : 'ничего, нажмите +' })];
  const said = `${sell ? 'Продаём' : 'Покупаем'}: ${lots.map(({ good, n }) => `${goodName(good).toLowerCase()} ${n}`).join(', ')}`;
  return [title,
    named(el('span', { className: 'mk-lots', role: 'img' }, ...lots.slice(0, 3).map(({ good, n }) => el('span', {}, figure('goods', good), String(n))), lots.length > 3 && el('small', { textContent: `и ещё ${lots.length - 3}` })), said),
    el('b', { className: sell ? 'mk-total up' : 'mk-total down', textContent: signed(sell ? total : -total) })];
}
