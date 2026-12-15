// credit — долг державы (Д5–Д7, Д10–Д13). Вся работа — в фазе finance, приказов нет.
// Казну и предел хранит stock: credit просит его событием account.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { INCOME_TURNS, RATE } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { STOCK, account, type Deposit, type StockState } from '../stock/api.ts';
import { CREDIT, type CreditState, type Interest } from './api.ts';

/** Д6: деньги, принятые складом за ход. */
const incomeOf = (events: readonly GameEvent[], power: PowerId): number =>
  events
    .filter((e) => e.type === 'stock/received' && (e.data as Deposit).power === power)
    .reduce((sum, e) => sum + ((e.data as Deposit).goods.money ?? 0), 0);

/** Д7: средний доход. */
const limitOf = (incomes: readonly number[]): number => Math.floor(incomes.reduce((sum, n) => sum + n, 0) / INCOME_TURNS);

/** Д11–Д13: ставка на следующий ход по долгу в конце этого. */
function nextRate(rate: number, debt: number, limit: number, wasInDebt: boolean): number {
  if (2 * debt > limit) return Math.min(RATE.max, rate + RATE.step);
  return wasInDebt && debt === 0 ? Math.max(RATE.min, rate - RATE.step) : rate;
}

export const credit = defineModule<CreditState>({
  id: CREDIT,
  init: ({ settings }) => Object.fromEntries(settings.powers.map((p) => [p, { incomes: Array<number>(INCOME_TURNS).fill(0), rate: RATE.start, inDebt: false }])),
  phases: {
    finance: ({ self, events, settings, read }) => {
      const state: CreditState = {};
      const out: GameEvent[] = [];
      for (const power of settings.powers) {
        const old = self[power]!;
        const shelf = read<StockState>(STOCK)[power]!;
        const incomes = [...old.incomes.slice(1), incomeOf(events, power)];
        const limit = limitOf(incomes);

        const owed = Math.max(0, -shelf.money);
        const interest = Math.ceil((owed * old.rate) / 100); // Д10
        if (interest) out.push({ type: 'credit/interest', data: { power, debt: owed, rate: old.rate, sum: interest } satisfies Interest });
        const debt = owed + interest;

        state[power] = { incomes, rate: nextRate(old.rate, debt, limit, old.inDebt), inDebt: debt > 0 };
        if (interest || limit !== shelf.limit) out.push(account(power, -interest, limit));
      }
      return { state, events: out };
    },
  },
});
