// credit — долг державы (Д5–Д7). Вся работа — в фазе finance, приказов нет.
// Казну и предел хранит stock: credit просит его событием account.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { INCOME_TURNS } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { STOCK, account, type Deposit, type StockState } from '../stock/api.ts';
import { CREDIT, type CreditState } from './api.ts';

/** Д6: деньги, принятые складом за ход. */
const incomeOf = (events: readonly GameEvent[], power: PowerId): number =>
  events
    .filter((e) => e.type === 'stock/received' && (e.data as Deposit).power === power)
    .reduce((sum, e) => sum + ((e.data as Deposit).goods.money ?? 0), 0);

/** Д7: средний доход. */
const limitOf = (incomes: readonly number[]): number => Math.floor(incomes.reduce((sum, n) => sum + n, 0) / INCOME_TURNS);

export const credit = defineModule<CreditState>({
  id: CREDIT,
  init: ({ settings }) => Object.fromEntries(settings.powers.map((p) => [p, { incomes: Array<number>(INCOME_TURNS).fill(0) }])),
  phases: {
    finance: ({ self, events, settings, read }) => {
      const state: CreditState = {};
      const out: GameEvent[] = [];
      for (const power of settings.powers) {
        const incomes = [...self[power]!.incomes.slice(1), incomeOf(events, power)];
        state[power] = { incomes };
        const limit = limitOf(incomes);
        if (limit !== read<StockState>(STOCK)[power]!.limit) out.push(account(power, 0, limit));
      }
      return { state, events: out };
    },
  },
});
