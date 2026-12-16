// stock — склад державы (С1–С3). В конце фазы 0 списывает по запросам в порядке их
// объявления и отказывает тому, на что не хватило; в фазе торговли — то же самое. В фазе поступления сначала принимает
// весь приход хода, потом так же отвечает на новые запросы (еда рабочих), в фазе гражданских — на еду полков. В финансах отвечает на запросы
// и меняет казну и предел долга, как объявлено. В фазе суши делит казну павшей державы (Э13).
//
// Настройки: modules.stock = { start: { lumber: 10, castIron: 10 }, extra: { spain: { grain: 4, money: 500 } } } —
// start заменяет стартовый склад целиком, extra прибавляет к нему отдельным державам (Ъ31).

import type { GameEvent, PowerId } from '../../core/index.ts';
import { GOODS, PLUNDER, START_STOCK, isGood, type Bundle, type Good } from '../../content/index.ts';
import { defineModule, extras, type PhaseCtx, type PhaseResult } from '../../engine/index.ts';
import { fallenIn, type Fallen } from '../politics/api.ts';
import { STOCK, has, type Account, type Claim, type Deposit, type Plunder, type Refusal, type StockState } from './api.ts';

export interface StockSettings {
  readonly start?: Bundle;
  readonly extra?: Readonly<Record<PowerId, Bundle>>;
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

/** Э13: доля казны павшей державы — захватчику столицы. Долг не переходит; кто пал в тот же ход сам, добычи не получает. */
function plunder(state: StockState, events: readonly GameEvent[], out: GameEvent[]): StockState {
  const fallen = fallenIn(events);
  for (const event of events) {
    if (event.type !== 'politics/fallen') continue;
    const { country: from, power } = event.data as Fallen;
    const money = Math.floor((Math.max(0, state[from]?.money ?? 0) * PLUNDER) / 100);
    if (!money || fallen.includes(power)) continue;
    state = add(add(state, from, { money }, -1, 'добыча'), power, { money }, 1, 'добыча');
    out.push({ type: 'stock/plundered', data: { power, from, money } satisfies Plunder });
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
    const same: StockState = Object.fromEntries(settings.powers.map((p) => [p, { ...shelf, limit: 0 }]));
    return extras<Bundle>(settings, STOCK).reduce((state, [power, more]) => add(state, power, more, 1, `прибавка ${power}`), same);
  },
  phases: {
    orders: answerClaims,
    // Проданное уходит сразу: до поступления его успели бы съесть рабочие.
    trade: answerClaims,
    land: ({ self, events }) => {
      const out: GameEvent[] = [];
      return { state: plunder(self as StockState, events, out), events: out };
    },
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
