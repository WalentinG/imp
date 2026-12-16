// Отношения держав между собой (Ы1–Ы5): считаются в сводке по событиям хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { DEAL_RELATION, STANDING_MAX, STANDING_MIN, STANDING_RECOVERY, WAR_STANDING } from '../../content/index.ts';
import type { Deal } from '../trade/api.ts';
import { pairKey, type DiplomacyState, type Pact, type Standing } from './api.ts';
import type { WarPrice } from './price.ts';
import { penalty } from './relations.ts';

/** Ы1: у каждой пары держав отношения 0. */
export const startStanding = (powers: readonly PowerId[]): Record<string, number> =>
  Object.fromEntries(powers.flatMap((a, i) => powers.slice(i + 1).map((b): [string, number] => [pairKey(a, b), 0])));

/** Ы2, Ы4, Ы5: на сколько событиями хода сдвинуты отношения двух держав, до роста к нулю; цена войны (Ы6, Ы7) — отдельно. */
export function standingShift(events: readonly GameEvent[], a: PowerId, b: PowerId, overseas: ReadonlySet<ProvinceId>): number {
  const between = (x: string, y: string): boolean => (x === a && y === b) || (x === b && y === a);
  const deals = events.filter((e) => e.type === 'trade/deal' && between((e.data as Deal).seller, (e.data as Deal).buyer)).length;
  const wars = events.filter((e) => e.type === 'diplomacy/war' && between((e.data as Pact).power, (e.data as Pact).to)).length;
  return DEAL_RELATION * deals - WAR_STANDING * wars - penalty(events, a, overseas) - penalty(events, b, overseas);
}

/** Ы3: ниже нуля отношения растут на 1 за ход, но не выше нуля. */
const recovery = (from: number): number => (from < 0 ? STANDING_RECOVERY : 0);

/** Новые отношения пары: рост к нулю, сдвиги хода, потом пределы Ы1. */
export const nextStanding = (from: number, shift: number): number => Math.min(STANDING_MAX, Math.max(STANDING_MIN, from + recovery(from) + shift));

/** Меняет `state.standing`, возвращает события об изменившихся парах. */
export function moveStanding(state: DiplomacyState, events: readonly GameEvent[], price: WarPrice, overseas: ReadonlySet<ProvinceId>): GameEvent[] {
  const out: GameEvent[] = [];
  for (const [key, from] of Object.entries(state.standing)) {
    const [a, b] = key.split('|') as [PowerId, PowerId];
    const to = nextStanding(from, standingShift(events, a, b, overseas) + (price.standing[key] ?? 0));
    state.standing[key] = to;
    if (to !== from) out.push({ type: 'diplomacy/standing', data: { a, b, from, to } satisfies Standing });
  }
  return out;
}

/** Э6, Э8: пары с павшей державой забываются. */
export const withoutFallen = (standing: DeepReadonly<DiplomacyState['standing']>, fallen: readonly string[]): DiplomacyState['standing'] =>
  Object.fromEntries(Object.entries(standing).filter(([key]) => !key.split('|').some((power) => fallen.includes(power))));
