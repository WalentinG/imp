// stock — склад державы (С1–С3). Списывает в конце фазы 0 по запросам в порядке их
// объявления и отказывает тому, на что не хватило; в фазе поступления принимает привезённое.
//
// Настройки: modules.stock = { start: { lumber: 10, castIron: 10 } }.

import type { GameEvent } from '../../core/index.ts';
import { GOODS, START_STOCK, isGood, type Bundle, type Good } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { STOCK, has, type Claim, type Deposit, type Refusal, type StockState } from './api.ts';

export interface StockSettings {
  readonly start?: Bundle;
}

function checked(bundle: Bundle, what: string): [Good, number][] {
  return Object.entries(bundle).map(([good, n]) => {
    if (!isGood(good) || !Number.isInteger(n) || n < 0) throw new Error(`stock: ${what}: ${good} = ${n}`);
    return [good, n];
  });
}

const add = (state: StockState, power: string, bundle: Bundle, sign: 1 | -1, what: string): StockState => {
  const shelf = { ...state[power]! };
  for (const [good, n] of checked(bundle, what)) shelf[good] += sign * n;
  return { ...state, [power]: shelf };
};

export const stock = defineModule<StockState>({
  id: STOCK,
  init: ({ settings }) => {
    const start = (settings.modules[STOCK] as StockSettings | undefined)?.start ?? START_STOCK;
    const shelf = Object.fromEntries(GOODS.map((g) => [g, 0])) as Record<Good, number>;
    for (const [good, n] of checked(start, 'стартовый склад')) shelf[good] = n;
    return Object.fromEntries(settings.powers.map((p) => [p, { ...shelf }]));
  },
  phases: {
    orders: ({ self, events }) => {
      let state = self as StockState;
      const out: GameEvent[] = [];
      for (const event of events) {
        if (event.type !== 'stock/claim') continue;
        const request = event.data as Claim;
        if (!state[request.power]) throw new Error(`stock: нет державы ${request.power}`);
        if (has(state, request.power, request.cost)) {
          state = add(state, request.power, request.cost, -1, `запрос ${request.id}`);
          out.push({ type: 'stock/spent', data: request });
        } else out.push({ type: 'stock/refused', data: { ...request, reason: 'не хватило материалов' } satisfies Refusal });
      }
      return { state, events: out };
    },
    delivery: ({ self, events }) => {
      let state = self as StockState;
      const out: GameEvent[] = [];
      for (const event of events) {
        if (event.type !== 'stock/deposit') continue;
        const { power, goods } = event.data as Deposit;
        if (!state[power]) throw new Error(`stock: нет державы ${power}`);
        state = add(state, power, goods, 1, 'поступление');
        out.push({ type: 'stock/received', data: { power, goods } });
      }
      return { state, events: out };
    },
  },
});
