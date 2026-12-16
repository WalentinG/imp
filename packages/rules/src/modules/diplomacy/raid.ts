// Нападение на племя: чего оно стоит державе в дипломатии (Й18, Й19). Считается в сводке по боям хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { PROVINCE_PENALTY } from '../../content/index.ts';
import type { Settings } from '../../engine/index.ts';
import type { Battle, Captured } from '../army/api.ts';
import { newWorld, tribesOnMap } from '../politics/api.ts';
import { hasPact, type Breach, type DiplomacyState } from './api.ts';

/** Кто на какое племя напал в этот ход, без повторов. */
export interface Raid {
  readonly power: PowerId;
  readonly tribe: string;
}

export function raidsIn(events: readonly GameEvent[], settings: Settings): Raid[] {
  const tribes = tribesOnMap(settings);
  const raids = events.filter((e) => e.type === 'army/battle').map((e) => e.data as Battle).flatMap(({ attacker, defender }): Raid[] => (defender !== null && tribes.includes(defender) ? [{ power: attacker, tribe: defender }] : []));
  return raids.filter((r, i) => raids.findIndex((o) => o.power === r.power && o.tribe === r.tribe) === i);
}

export const raided = (raids: readonly Raid[], power: PowerId, minor: string): boolean => raids.some((r) => r.power === power && r.tribe === minor);

/** Й18: напал, а был пакт — слово нарушено (Ы11). `state` — до сводки: племя могло и пасть. */
export const breaches = (state: DeepReadonly<DiplomacyState>, raids: readonly Raid[]): GameEvent[] =>
  raids.filter((r) => hasPact(state, r.power, r.tribe)).map(({ power }) => ({ type: 'diplomacy/breach', data: { power, reason: 'pact' } satisfies Breach }));

/** Й18: представительство закрыто, помощь снята, пакта нет; отношения обнуляет сводка. Меняет `state`. */
export function estrange(state: DiplomacyState, raids: readonly Raid[]): void {
  for (const { power, tribe } of raids) {
    delete state.missions[power]?.[tribe];
    delete state.aid[power]?.[tribe];
    state.pacts = state.pacts.filter(([p, m]) => p !== power || m !== tribe);
  }
}

/** Й19: сколько теряет держава у каждого племени за области Нового Света, захваченные в этот ход. */
export function raidPenalty(events: readonly GameEvent[], settings: Settings, power: PowerId): number {
  const overseas = newWorld(settings);
  return PROVINCE_PENALTY * events.filter((e) => e.type === 'politics/captured').map((e) => e.data as Captured).filter((c) => c.power === power && overseas.has(c.province)).length;
}
