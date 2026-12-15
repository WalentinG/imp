// credit — долг державы (Д5–Д18). Вся работа — в фазе finance, приказов нет: предел, проценты,
// распродажа (sale.ts), предупреждение или банкротство, ставка.
// Казну и предел хранит stock: credit просит его событием account, а проданное — обычным claim.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { BANKRUPT_TURNS, INCOME_TURNS, RATE } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { POLITICS, playing, type PoliticsState } from '../politics/api.ts';
import { STOCK, account, claim, type Deposit, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, creditPercent, rateDiscount, type TechnologyState } from '../technology/api.ts';
import { TRADE, type TradeState } from '../trade/api.ts';
import { CREDIT, type Bankrupt, type CreditState, type Interest, type Sold, type Warning } from './api.ts';
import { sellOff } from './sale.ts';

/** Д6: деньги, принятые складом за ход. */
const incomeOf = (events: readonly GameEvent[], power: PowerId): number =>
  events
    .filter((e) => e.type === 'stock/received' && (e.data as Deposit).power === power)
    .reduce((sum, e) => sum + ((e.data as Deposit).goods.money ?? 0), 0);

/** Д7, У21: средний доход с прибавкой науки; вниз один раз. */
const limitOf = (incomes: readonly number[], percent: number): number => Math.floor((incomes.reduce((sum, n) => sum + n, 0) * percent) / (INCOME_TURNS * 100));

/** Д11–Д13: ставка на следующий ход по долгу в конце этого. */
function nextRate(rate: number, debt: number, limit: number, wasInDebt: boolean): number {
  if (2 * debt > limit) return Math.min(RATE.max, rate + RATE.step);
  return wasInDebt && debt === 0 ? Math.max(RATE.min, rate - RATE.step) : rate;
}

export const credit = defineModule<CreditState>({
  id: CREDIT,
  init: ({ settings }) => Object.fromEntries(settings.powers.map((p) => [p, { incomes: Array<number>(INCOME_TURNS).fill(0), rate: RATE.start, inDebt: false, over: 0 }])),
  phases: {
    finance: ({ self, events, board, settings, read }) => {
      const state = { ...self } as CreditState;
      const science = read<TechnologyState>(TECHNOLOGY);
      const out: GameEvent[] = [];
      for (const power of playing(board, settings, read<PoliticsState>(POLITICS))) {
        const old = self[power]!;
        const shelf = read<StockState>(STOCK)[power]!;
        const incomes = [...old.incomes.slice(1), incomeOf(events, power)];
        const limit = limitOf(incomes, creditPercent(science, power));

        const owed = Math.max(0, -shelf.money);
        const rate = old.rate - rateDiscount(science, power); // У22
        const interest = old.over >= BANKRUPT_TURNS ? 0 : Math.ceil((owed * rate) / 100); // Д10, Д18
        if (interest) out.push({ type: 'credit/interest', data: { power, debt: owed, rate, sum: interest } satisfies Interest });

        // Д14, Д15: первый ход за пределом — только предупреждение, дальше распродажа.
        const excess = owed + interest - limit;
        const { goods, sum } = sellOff(shelf, read<TradeState>(TRADE).prices, old.over ? excess : 0);
        if (sum) out.push(claim(`${CREDIT}:${power}`, power, goods), { type: 'credit/sold', data: { power, goods, sum } satisfies Sold });

        const debt = Math.max(0, owed + interest - sum);
        const over = debt > limit ? old.over + 1 : 0;
        if (over === 1) out.push({ type: 'credit/warning', data: { power, debt, limit } satisfies Warning });
        if (over === BANKRUPT_TURNS) out.push({ type: 'credit/bankrupt', data: { power, debt } satisfies Bankrupt });

        state[power] = { incomes, rate: nextRate(old.rate, debt, limit, old.inDebt), inDebt: debt > 0, over };
        const change = sum - interest;
        if (change || limit !== shelf.limit) out.push(account(power, change, limit));
      }
      return { state, events: out };
    },
  },
});
