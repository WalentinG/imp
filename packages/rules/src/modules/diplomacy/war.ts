// Война и мир (Ю1–Ю4, Ю7): проверка приказов `war` и `peace`, объявления и мир хода.

import { OK, no, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, minorsLeft, playing, type PoliticsState } from '../politics/api.ts';
import { end } from './alliance.ts';
import { DIPLOMACY, alliedWith, atWar, hasPact, type Breach, type Declared, type DiplomacyState, type Pact, type Relation, type WarReason } from './api.ts';
import { answers } from './calls.ts';
import { unknown } from './checks.ts';

/** { order: 'war', to: 'spain' } — держава или малая страна на карте. */
export function checkWar(order: Order, ctx: ReadCtx): Verdict {
  const { power, to } = order;
  if (to === power) return no('это ты сам');
  const politics = ctx.read<PoliticsState>(POLITICS);
  if (typeof to !== 'string' || ![...playing(ctx.board, ctx.settings, politics), ...minorsLeft(ctx.settings, politics)].includes(to)) return no('нет такой страны');
  if (unknown(ctx, power, to)) return no('столица племени не открыта'); // Й14
  return atWar(ctx.read<DiplomacyState>(DIPLOMACY), power, to) ? no('война уже идёт') : OK;
}

/** { order: 'peace', to: 'spain' } */
export function checkPeace(order: Order, ctx: ReadCtx): Verdict {
  return atWar(ctx.read<DiplomacyState>(DIPLOMACY), order.power, order.to as string) ? OK : no('войны нет');
}

/** Ю1, Ю7: объявления хода; `reason` — заступничество (Ы28), иначе ответ на вызов (Ы17) или своя воля. Меняет `state`. */
export function declare(state: DiplomacyState, orders: readonly Order[], reason?: WarReason): GameEvent[] {
  const events: GameEvent[] = [];
  for (const order of orders) {
    const [power, to] = [order.power, order.to as string];
    if (atWar(state, power, to)) {
      events.push({ type: 'diplomacy/orderDropped', data: { order, reason: 'война уже объявлена' } });
      continue;
    }
    state.wars.push([power, to]);
    const why = reason ?? (answers(state, power, to) ? 'call' : 'own');
    events.push({ type: 'diplomacy/war', data: { power, to, reason: why } satisfies Declared });
    if (hasPact(state, power, to)) {
      state.pacts = state.pacts.filter(([p, m]) => p !== power || m !== to); // Ы10: пакт снимает только война; Ы11: слово нарушено
      events.push({ type: 'diplomacy/breach', data: { power, reason: 'pact' } satisfies Breach });
    }
    if (alliedWith(state, power, to)) {
      events.push(end(state, power, to, 'war')); // Ы21: на вызов можно ответить и союзнику напавшего, слово цело; иначе Ы11
      if (why !== 'call') events.push({ type: 'diplomacy/breach', data: { power, reason: 'ally' } satisfies Breach });
    }
    const from = state.relations[power]![to];
    if (from === undefined) continue; // держава: отношений с ней нет
    state.relations[power]![to] = 0;
    delete state.missions[power]![to];
    delete state.aid[power]![to];
    if (from) events.push({ type: 'diplomacy/relation', data: { power, minor: to, from, to: 0 } satisfies Relation });
  }
  return events;
}

/** Ю3, Ю4: мир с малой страной сразу, между державами — когда предложили обе, в этот ход или в прошлый. Меняет `state`. */
export function reconcile(state: DiplomacyState, orders: readonly Order[], powers: readonly string[]): GameEvent[] {
  const now = orders.map((o): [string, string] => [o.power, o.to as string]);
  const all = [...state.offers, ...now];
  const offered = (from: string, to: string): boolean => !powers.includes(from) || all.some(([a, b]) => a === from && b === to);
  const events: GameEvent[] = now.filter(([, to]) => powers.includes(to)).map(([power, to]) => ({ type: 'diplomacy/peaceOffered', data: { power, to } satisfies Pact }));
  const over = state.wars.filter(([a, b]) => offered(a, b) && offered(b, a));
  events.push(...over.map(([power, to]) => ({ type: 'diplomacy/peace', data: { power, to } satisfies Pact })));
  state.wars = state.wars.filter((w) => !over.includes(w));
  state.offers = now.filter(([a, b]) => atWar(state, a, b));
  return events;
}
