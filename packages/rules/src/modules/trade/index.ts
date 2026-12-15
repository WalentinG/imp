// trade — торговля держав (Т1–Т8, Ф1–Ф3, Б1–Б7).
// Вся работа — в фазе trade: принять план, провести сделки, рассчитаться со складом.
// Проверка приказа — checks.ts, сделки по одному товару — deals.ts.

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import { START_PRICE, TRADE_GOODS, type Good } from '../../content/index.ts';
import { defineModule, type PhaseCtx } from '../../engine/index.ts';
import { STOCK, claim, deposit, type StockState } from '../stock/api.ts';
import { TRANSPORT, freeHolds, type TransportState } from '../transport/api.ts';
import { TRADE, type Deal, type TradePlan, type TradeState } from './api.ts';
import { checkTrade, planOf } from './checks.ts';
import { tradeGood, turnOrder, type Trader } from './deals.ts';

type Plans = Record<PowerId, TradePlan>;
type Tally = Partial<Record<Good, number>>;

/** Т3: планы с учётом приказов хода. Раздел 8: из двух приказов державы действует первый. */
function newPlans(old: Plans, orders: readonly Order[], out: GameEvent[]): Plans {
  const plans = { ...old };
  for (const order of orders)
    if (orders.find((o) => o.power === order.power) === order) plans[order.power] = planOf(order);
    else out.push({ type: 'trade/orderDropped', data: { order, reason: 'такой приказ уже отдан' } });
  return plans;
}

/** Б3, Б6, Ф1: державы в порядке хода; склад и казна — какими их оставила фаза 0. */
function traders(ctx: PhaseCtx<TradeState>, plans: Plans): Trader[] {
  return turnOrder(ctx.settings.powers, ctx.turn).map((power) => {
    const shelf = ctx.read<StockState>(STOCK)[power]!;
    const free = freeHolds(ctx.read<TransportState>(TRANSPORT), ctx.events, power);
    return { power, plan: plans[power]!, shelf, free, holds: free, money: shelf.money };
  });
}

/** Б7: проданное и плата списываются сейчас, купленное и выручка придут в поступлении. */
function payment(power: PowerId, deals: readonly Deal[]): GameEvent[] {
  const out: Tally = {};
  const back: Tally = {};
  const put = (tally: Tally, good: Good, n: number): void => {
    tally[good] = (tally[good] ?? 0) + n;
  };
  for (const { seller, buyer, good, count, price } of deals) {
    if (seller === power) {
      put(out, good, count);
      put(back, 'money', count * price);
    }
    if (buyer === power) {
      put(out, 'money', count * price);
      put(back, good, count);
    }
  }
  return Object.keys(out).length ? [claim(`${TRADE}:${power}`, power, out), deposit(power, back)] : [];
}

export const trade = defineModule<TradeState>({
  id: TRADE,

  init: ({ settings }) => ({ plans: Object.fromEntries(settings.powers.map((p) => [p, { bids: {}, offers: {} }])) }),

  orders: { trade: checkTrade },

  phases: {
    trade: (ctx) => {
      const events: GameEvent[] = [];
      const plans = newPlans(ctx.self.plans as Plans, ctx.orders, events);
      const row = traders(ctx, plans);
      const book: Deal[] = [];
      for (const good of TRADE_GOODS) {
        const { deals, cuts } = tradeGood(good, START_PRICE[good], row);
        book.push(...deals);
        events.push(...deals.map((data) => ({ type: 'trade/deal', data })), ...cuts.map((data) => ({ type: 'trade/cut', data })));
      }
      for (const power of ctx.settings.powers) events.push(...payment(power, book));
      return { state: { plans }, events };
    },
  },
});
