// Проверка приказа trade: по состоянию на начало хода (раздел 8 свода).
// Трюмы, занятые перевозкой, здесь ещё не известны: они урезают план уже в ходе.

import { OK, no, type Order, type Verdict } from '../../core/index.ts';
import { isGood, isTradeGood } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { STOCK, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, bidLimit, type TechnologyState } from '../technology/api.ts';
import { TRANSPORT, type TransportState } from '../transport/api.ts';
import type { Lots, TradePlan } from './api.ts';

const isTable = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Что не так с набором «товар → сколько»; null — всё в порядке. */
export function lotsError(lots: unknown): string | null {
  if (!isTable(lots)) return 'нужна таблица: товар → сколько';
  for (const [good, n] of Object.entries(lots)) {
    if (!isGood(good)) return `нет товара ${good}`;
    if (!isTradeGood(good)) return `товаром ${good} не торгуют`;
    if (!Number.isSafeInteger(n) || (n as number) < 1) return `число для ${good} не целое или меньше 1`;
  }
  return null;
}

/** План из приказа; пропущенное поле — пусто. */
export const planOf = (order: Order): TradePlan => ({ bids: { ...(order.bids as Lots) }, offers: { ...(order.offers as Lots) } });

/** { order: 'trade', bids: { coal: 3 }, offers: { cloth: 2 } } — план целиком; без полей — снять. */
export function checkTrade(order: Order, ctx: ReadCtx): Verdict {
  const wrong = lotsError(order.bids ?? {}) ?? lotsError(order.offers ?? {});
  if (wrong) return no(wrong);
  const { bids, offers } = planOf(order);
  const most = bidLimit(ctx.read<TechnologyState>(TECHNOLOGY), order.power);
  if (Object.keys(bids).length > most) return no(`заявок больше ${most}`);
  const both = Object.keys(bids).find((good) => good in offers);
  if (both) return no(`${both} нельзя и покупать, и продавать`);
  const shelf = ctx.read<StockState>(STOCK)[order.power]!;
  const holds = ctx.read<TransportState>(TRANSPORT).holds[order.power]!;
  for (const [good, n] of Object.entries(offers)) if (n > shelf[good as keyof Lots]) return no(`на складе нет столько ${good}`);
  for (const [good, n] of Object.entries({ ...bids, ...offers })) if (n > holds) return no(`${good}: ${n}, а трюмов всего ${holds}`);
  return OK;
}
