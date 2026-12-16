// Союзы держав (Ы12–Ы15): проверка приказов `ally` и `leave`, выходы и новые союзы хода.

import { OK, no, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import { ALLY_STANDING } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, playing, type PoliticsState } from '../politics/api.ts';
import { DIPLOMACY, alliedWith, atWar, pairKey, standingOf, type AllianceEnded, type Allied, type DiplomacyState, type Pact } from './api.ts';

const own = (ctx: ReadCtx): DiplomacyState => ctx.read<DiplomacyState>(DIPLOMACY) as DiplomacyState;

/** { order: 'ally', to: 'spain' } */
export function checkAlly(order: Order, ctx: ReadCtx): Verdict {
  const { power, to } = order;
  if (to === power) return no('это ты сам');
  if (typeof to !== 'string' || !playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS)).includes(to)) return no('нет такой державы');
  const state = own(ctx);
  if (atWar(state, power, to)) return no('идёт война');
  if (alliedWith(state, power, to)) return no('союз уже есть');
  const now = standingOf(state, power, to);
  return now < ALLY_STANDING ? no(`отношения ${now}, а нужно ${ALLY_STANDING}`) : OK;
}

/** { order: 'leave', to: 'spain' } */
export const checkLeave = (order: Order, ctx: ReadCtx): Verdict => (alliedWith(own(ctx), order.power, order.to as string) ? OK : no('союза нет'));

/** Союз кончился: убирает его из `state`, возвращает событие. Слово за это нарушает тот, кто нарушил (Ы11). */
export function end(state: DiplomacyState, power: string, other: string, reason: AllianceEnded['reason']): GameEvent {
  state.alliances = state.alliances.filter((key) => key !== pairKey(power, other));
  return { type: 'diplomacy/allianceEnded', data: { power, with: other, reason } satisfies AllianceEnded };
}

/** Ы15, Ы12: выходы хода, потом новые союзы. Меняет `state`. Предложение живёт свой ход и следующий, как мир (Ю3). */
export function unite(state: DiplomacyState, leaves: readonly Order[], offers: readonly Order[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (const { power, to } of leaves) {
    if (alliedWith(state, power, to as string)) events.push(end(state, power, to as string, 'leave'));
    else events.push({ type: 'diplomacy/orderDropped', data: { order: { power, order: 'leave', to }, reason: 'союза уже нет' } });
  }
  const now: [string, string][] = [];
  for (const order of offers) {
    const [power, to] = [order.power, order.to as string];
    const reason = atWar(state, power, to) ? 'идёт война' : alliedWith(state, power, to) ? 'союз уже есть' : null;
    if (reason) events.push({ type: 'diplomacy/orderDropped', data: { order, reason } });
    else {
      now.push([power, to]);
      events.push({ type: 'diplomacy/allianceOffered', data: { power, to } satisfies Pact });
    }
  }
  const all = [...state.proposals, ...now];
  const agreed = (a: string, b: string): boolean => all.some(([x, y]) => x === a && y === b) && all.some(([x, y]) => x === b && y === a);
  for (const [power, to] of now) {
    if (!agreed(power, to) || alliedWith(state, power, to) || atWar(state, power, to)) continue;
    const [a, b] = pairKey(power, to).split('|') as [string, string];
    state.alliances.push(pairKey(power, to));
    events.push({ type: 'diplomacy/allied', data: { a, b } satisfies Allied });
  }
  state.proposals = now.filter(([a, b]) => !alliedWith(state, a, b));
  return events;
}
