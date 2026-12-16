// Вызов союзника (Ы16–Ы21): кого зовут, кто ответил, кто нет.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { end } from './alliance.ts';
import { alliedWith, alliesOf, atWar, type Breach, type Call, type Declared, type DiplomacyState } from './api.ts';

/** Ы17: приказ `war` державы против напавшего отвечает на вызов, если он ещё ждёт ответа. */
export const answers = (state: DiplomacyState, power: PowerId, to: string): boolean => state.calls.some((c) => c.ally === power && c.attacker === to);

/** Ы16, Ы20: новые вызовы — союзникам жертвы, если держава напала по своей воле или заступаясь. Ответ на вызов вызовов не рождает. Меняет `state.calls`. */
export function summon(state: DiplomacyState, wars: readonly GameEvent[], powers: readonly PowerId[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (const { type, data } of wars) {
    const { power: attacker, to: victim, reason } = data as Declared;
    if (type !== 'diplomacy/war' || reason === 'call' || !powers.includes(victim)) continue;
    for (const ally of alliesOf(state, victim).filter((a) => a !== attacker)) {
      const call: Call = { ally, victim, attacker };
      state.calls.push(call);
      events.push({ type: 'diplomacy/called', data: call });
    }
  }
  return events;
}

/**
 * Ы18, Ы19: вызовы прошлого хода. Снимаются без штрафа, если союза уже нет, война нападавшего с жертвой кончилась или союзник воюет с напавшим.
 * Остальные — отказ: союз с жертвой кончается, слово нарушено. Выход из союза в ход ответа ответом не считается. Меняет `state.calls`.
 */
export function judge(state: DiplomacyState, old: readonly Call[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (const { ally, victim, attacker } of old) {
    if (!alliedWith(state, ally, victim) || !atWar(state, attacker, victim) || atWar(state, ally, attacker)) continue;
    events.push(end(state, ally, victim, 'refusal'), { type: 'diplomacy/breach', data: { power: ally, reason: 'call' } satisfies Breach });
  }
  return events;
}
