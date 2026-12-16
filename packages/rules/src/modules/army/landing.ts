// Атаки через море (Щ42–Щ47): погрузка на корабли, утонувшие и сорванные высадки. До боёв хода; дальше десант — обычная армия.

import type { GameEvent } from '../../core/index.ts';
import { borders } from '../../board/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { landingIn, type LandingShip } from '../navy/api.ts';
import { POLITICS, type PoliticsState } from '../politics/api.ts';
import type { ArmyState, Died, Regiment } from './api.ts';
import { calledOff } from './campaign.ts';
import type { Move } from './march.ts';

/** Щ45: по месту на каждый трюм, корабли в порядке постройки. */
const berths = (ships: readonly LandingShip[]): LandingShip['fate'][] => ships.flatMap(({ holds, fate }) => Array<LandingShip['fate']>(holds).fill(fate));

/** Оставляет атаки, которые состоятся. Приказ отпадает целиком: и те его полки, что шли по суше, остаются на месте. */
export function embark(ctx: PhaseCtx<ArmyState>, regiments: readonly Regiment[], attacks: readonly Move[]): { regiments: Regiment[]; attacks: Move[]; events: GameEvent[] } {
  const { owners } = ctx.read<PoliticsState>(POLITICS);
  const free = new Map<string, LandingShip['fate'][]>();
  const drowned = new Set<string>();
  const events: GameEvent[] = [];
  const left = attacks.flatMap((move): Move[] => {
    const { order, power, names, to } = move;
    const aboard = names.filter((id) => !borders(ctx.board, regiments.find((r) => r.id === id)!.province, to));
    if (!aboard.length) return [move];
    const drop = (reason: string): Move[] => {
      events.push({ type: 'army/orderDropped', data: { order, reason } });
      return [];
    };
    const ships = landingIn(ctx.events, power, to);
    if (!ships) return drop(calledOff(ctx, power, to, owners[to] ?? null) ?? 'высадка сорвана');
    const key = `${power}|${to}`;
    if (!free.has(key)) free.set(key, berths(ships));
    if (free.get(key)!.length < aboard.length) return drop('нет места на кораблях'); // Щ44
    const fates = free.get(key)!.splice(0, aboard.length);
    for (const [i, id] of aboard.entries())
      if (fates[i] === 'sunk') {
        drowned.add(id);
        events.push({ type: 'army/died', data: { power, regiment: id, reason: 'утонул' } satisfies Died });
      }
    const going = names.filter((id) => !drowned.has(id));
    return fates.includes('gone') || !going.length ? drop('высадка сорвана') : [{ ...move, names: going }]; // Щ46
  });
  return { regiments: regiments.filter((r) => !drowned.has(r.id)), attacks: left, events };
}
