// stock — склад державы (С1–С3). В конце фазы 0 списывает по запросам в порядке их
// объявления и отказывает тому, на что не хватило; в фазе торговли — то же самое. В фазе поступления сначала принимает
// весь приход хода, потом так же отвечает на новые запросы (еда рабочих), в фазе гражданских — на еду полков. В финансах отвечает на запросы
// и меняет казну и предел долга, как объявлено.
//
// Настройки: modules.stock = { start: { lumber: 10, castIron: 10 } } — заменяет стартовый склад целиком.

import type { GameEvent } from '../../core/index.ts';
import { GOODS, START_STOCK, isGood, type Bundle, type Good } from '../../content/index.ts';
import { defineModule, type PhaseCtx, type PhaseResult } from '../../engine/index.ts';
import { STOCK, has, type Account, type Claim, type Deposit, type Refusal, type StockState } from './api.ts';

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

/** Принимает весь приход, объявленный за ход. */
function receive(state: StockState, events: readonly GameEvent[], out: GameEvent[]): StockState {
  for (const event of events) {
    if (event.type !== 'stock/deposit') continue;
    const { power, goods } = event.data as Deposit;
    if (!state[power]) throw new Error(`stock: нет державы ${power}`);
    state = add(state, power, goods, 1, 'поступление');
    out.push({ type: 'stock/received', data: { power, goods } });
  }
  return state;
}

/**
 * Отвечает на запросы, на которые в этом ходу ещё не было ответа. События копятся за весь ход,
 * поэтому в поступлении снова видны запросы фазы 0: второй раз они не списываются.
 */
function settle(state: StockState, events: readonly GameEvent[], out: GameEvent[]): StockState {
  const answered = new Set(events.filter((e) => e.type === 'stock/spent' || e.type === 'stock/refused').map((e) => (e.data as Claim).id));
  for (const event of events) {
    if (event.type !== 'stock/claim') continue;
    const request = event.data as Claim;
    if (answered.has(request.id)) continue;
    if (!state[request.power]) throw new Error(`stock: нет державы ${request.power}`);
    if (has(state, request.power, request.cost)) {
      state = add(state, request.power, request.cost, -1, `запрос ${request.id}`);
      out.push({ type: 'stock/spent', data: request });
    } else out.push({ type: 'stock/refused', data: { ...request, reason: 'не хватило материалов' } satisfies Refusal });
  }
  return state;
}

/** Казна и предел долга: без отказов, казна может уйти и за предел. */
function adjust(state: StockState, events: readonly GameEvent[]): StockState {
  for (const event of events) {
    if (event.type !== 'stock/account') continue;
    const { power, change, limit } = event.data as Account;
    const shelf = state[power];
    if (!shelf || !Number.isSafeInteger(change) || !Number.isSafeInteger(limit) || limit < 0) throw new Error(`stock: счёт ${power}: ${change}, предел ${limit}`);
    state = { ...state, [power]: { ...shelf, money: shelf.money + change, limit } };
  }
  return state;
}

const answerClaims = ({ self, events }: PhaseCtx<StockState>): PhaseResult<StockState> => {
  const out: GameEvent[] = [];
  return { state: settle(self as StockState, events, out), events: out };
};

export const stock = defineModule<StockState>({
  id: STOCK,
  init: ({ settings }) => {
    const start = (settings.modules[STOCK] as StockSettings | undefined)?.start ?? START_STOCK;
    const shelf = Object.fromEntries(GOODS.map((g) => [g, 0])) as Record<Good, number>;
    for (const [good, n] of checked(start, 'стартовый склад')) shelf[good] = n;
    return Object.fromEntries(settings.powers.map((p) => [p, { ...shelf, limit: 0 }]));
  },
  phases: {
    orders: answerClaims,
    // Проданное уходит сразу: до поступления его успели бы съесть рабочие.
    trade: answerClaims,
    delivery: ({ self, events }) => {
      const out: GameEvent[] = [];
      const full = receive(self as StockState, events, out);
      return { state: settle(full, events, out), events: out };
    },
    // Полки едят то, что осталось после рабочих (Ш7).
    civilians: answerClaims,
    finance: ({ self, events }) => {
      const out: GameEvent[] = [];
      return { state: adjust(settle(self as StockState, events, out), events), events: out };
    },
  },
});
