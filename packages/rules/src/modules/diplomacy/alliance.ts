// Союзы держав (Ы12–Ы15, Ы34): проверка приказов `ally` и `leave`, выходы и новые союзы хода.

import { OK, no, type GameEvent, type Order, type Verdict } from '../../core/index.ts';
import { ALLY_STANDING } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, playing, type PoliticsState } from '../politics/api.ts';
import { DIPLOMACY, alliedWith, atWar, pairKey, sharedWars, standingOf, type AllianceEnded, type Allied, type Declared, type DiplomacyState, type Pact } from './api.ts';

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

/** Ы15, Ы12: выходы хода, потом новые союзы; Ы34: союзники сразу вступают в войны друг друга — те, что шли до новых союзов хода. Меняет `state`. Предложение живёт свой ход и следующий, как мир (Ю3). */
export function unite(state: DiplomacyState, leaves: readonly Order[], offers: readonly Order[], powers: readonly string[]): GameEvent[] {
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
  const joined: Pact[] = [];
  const before = { ...state, wars: [...state.wars] };
  for (const [power, to] of now) {
    if (!agreed(power, to) || alliedWith(state, power, to) || atWar(state, power, to)) continue;
    const [a, b] = pairKey(power, to).split('|') as [string, string];
    state.alliances.push(pairKey(power, to));
    events.push({ type: 'diplomacy/allied', data: { a, b } satisfies Allied });
    joined.push(...sharedWars(before, a, b, powers));
  }
  for (const { power, to } of joined) {
    // Два новых союза хода могли свести державу с тем же врагом или подружить с ним.
    if (atWar(state, power, to) || alliedWith(state, power, to)) continue;
    state.wars.push([power, to]);
    events.push({ type: 'diplomacy/war', data: { power, to, reason: 'alliance' } satisfies Declared });
  }
  state.proposals = now.filter(([a, b]) => !alliedWith(state, a, b));
  return events;
}

/** Ы22: союзники воевали с одним врагом (`before` — войны до мира хода), а теперь воюет только один — союз кончается без штрафа. Мир обоих в один ход союз не трогает. */
export function parted(state: DiplomacyState, before: readonly [string, string][]): GameEvent[] {
  const fought = (a: string, b: string): boolean => before.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const events: GameEvent[] = [];
  for (const key of [...state.alliances]) {
    const [a, b] = key.split('|') as [string, string];
    const enemies = [...new Set(before.flat())].filter((e) => e !== a && e !== b && fought(a, e) && fought(b, e));
    const alone = enemies.find((e) => atWar(state, a, e) !== atWar(state, b, e));
    if (alone === undefined) continue;
    events.push(end(state, atWar(state, a, alone) ? b : a, atWar(state, a, alone) ? a : b, 'peace'));
  }
  return events;
}
