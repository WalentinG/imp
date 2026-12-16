// trade — торговля (Т1–Т8, Ф1–Ф5, Б1–Б8, Ц1–Ц6, В1–В8), воюющие не торгуют (Ю6).
// Фаза trade: принять план, провести сделки, сдвинуть цены, списать проданное и плату.
// Фаза naval, после navy: объявить приход купленного и выручки без пойманного, прибыль с купленной земли (profit.ts, Й31).
// Проверка приказа — checks.ts, сделки по одному товару — deals.ts, цены — prices.ts,
// малые страны — minors.ts.
//
// Настройки: modules.trade = { minors: [{ id: 'saxony', sells: { coal: 5 }, buys: { cloth: 3 } }] }.
// У страны с карты (politics.minors) поля sells нет: она продаёт сырьё со своей земли.

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import { START_PRICE, TRADE_GOODS, type Bundle, type Good } from '../../content/index.ts';
import { defineModule, type PhaseCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, relationOf, type DiplomacyState } from '../diplomacy/api.ts';
import { caughtFrom } from '../navy/api.ts';
import { POLITICS, hostOf, ifPlaying, playing, type PoliticsState } from '../politics/api.ts';
import { STOCK, available, claim, deposit, type StockState } from '../stock/api.ts';
import { freeHolds } from '../transport/api.ts';
import { TRADE, dealsIn, turnOrder, type Deal, type Priced, type TradePlan, type TradeState } from './api.ts';
import { checkTrade, planOf } from './checks.ts';
import { tradeGood, type Trader } from './deals.ts';
import { checkMinors, minorsAt } from './minors.ts';
import { nextPrice } from './prices.ts';
import { profits } from './profit.ts';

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

/** Б3, Б6, Ф1: державы в порядке хода; склад и казна — какими их оставила фаза 0, с пределом долга. */
function traders(ctx: PhaseCtx<TradeState>, plans: Plans): Trader[] {
  return turnOrder(playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS)), ctx.turn).map((power) => {
    const shelf = ctx.read<StockState>(STOCK)[power]!;
    const free = freeHolds(ctx.events, power);
    return { power, plan: plans[power]!, shelf, free, holds: free, money: available(shelf, 'money') };
  });
}

const put = (tally: Tally, good: Good, n: number): void => {
  tally[good] = (tally[good] ?? 0) + n;
};

/** Б7: проданное и плата; склад списывает их в фазе торговли. */
function payment(power: PowerId, deals: readonly Deal[]): GameEvent[] {
  const out: Tally = {};
  for (const { seller, buyer, good, count, price } of deals) {
    if (seller === power) put(out, good, count);
    if (buyer === power) put(out, 'money', count * price);
  }
  return Object.keys(out).length ? [claim(`${TRADE}:${power}`, power, out)] : [];
}

/**
 * Б7: купленное и выручка; склад примет их в поступлении. Щ39: пойманное `caught` не приходит, а за то, что держава
 * везла малой стране сама, нет и денег. Один товар держава либо покупает, либо продаёт (Т8), поэтому сделки не спутать.
 */
function income(power: PowerId, deals: readonly Deal[], caught: Bundle, powers: readonly PowerId[]): GameEvent[] {
  const back: Tally = {};
  for (const { seller, buyer, good, count, price } of deals) {
    if (seller === power) put(back, 'money', count * price);
    if (buyer === power) put(back, good, count);
  }
  for (const [good, n] of Object.entries(caught) as [Good, number][]) {
    if (back[good]) put(back, good, -n);
    else put(back, 'money', -n * deals.find((d) => d.seller === power && d.good === good && !powers.includes(d.buyer))!.price);
  }
  return Object.keys(back).length ? [deposit(power, back)] : [];
}

export const trade = defineModule<TradeState>({
  id: TRADE,

  init: ({ settings }) => {
    checkMinors(settings);
    return { plans: Object.fromEntries(settings.powers.map((p) => [p, { bids: {}, offers: {} }])), prices: { ...START_PRICE } };
  },

  orders: ifPlaying({ trade: checkTrade }),

  phases: {
    trade: (ctx) => {
      const events: GameEvent[] = [];
      const plans = newPlans(ctx.self.plans as Plans, ctx.orders, events);
      const row = traders(ctx, plans);
      const minors = minorsAt(ctx);
      const politics = ctx.read<PoliticsState>(POLITICS);
      /** Й38: хозяин в своей колонии первый. */
      const relation = (power: PowerId, minor: string): number => (hostOf(politics, minor) === power ? Infinity : relationOf(ctx.read<DiplomacyState>(DIPLOMACY), power, minor));
      /** Ю6, Й38: воюющие не торгуют, и колония не торгует с врагом хозяина. */
      const enemies = (a: string, b: string): boolean => atWar(ctx.read<DiplomacyState>(DIPLOMACY), hostOf(politics, a), hostOf(politics, b));
      const prices = { ...ctx.self.prices };
      const book: Deal[] = [];
      for (const good of TRADE_GOODS) {
        const from = prices[good];
        const { deals, cuts, demand, supply } = tradeGood(good, from, row, minors, relation, enemies);
        prices[good] = nextPrice(good, from, demand, supply);
        book.push(...deals);
        events.push(...deals.map((data) => ({ type: 'trade/deal', data })), ...cuts.map((data) => ({ type: 'trade/cut', data })));
        if (demand || supply) events.push({ type: 'trade/priced', data: { good, from, to: prices[good], demand, supply } satisfies Priced });
      }
      for (const power of playing(ctx.board, ctx.settings, politics)) events.push(...payment(power, book));
      return { state: { plans, prices }, events };
    },

    naval: (ctx) => {
      const { board, settings, read, events } = ctx;
      const book = dealsIn(events);
      const incomes = playing(board, settings, read<PoliticsState>(POLITICS)).flatMap((power) => income(power, book, caughtFrom(events, power, 'trade'), settings.powers));
      return { events: [...incomes, ...profits(ctx)] };
    },
  },
});
