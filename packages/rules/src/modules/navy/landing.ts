// Места для десанта (Щ42, Щ45, Щ46): какие корабли стояли у берега с начала хода и что с ними стало к концу фазы `naval`.

import { SHIPS } from '../../content/index.ts';
import type { DeepReadonly, GameEvent } from '../../core/index.ts';
import { holdsLanding, type Evaded, type Landing, type LandingShip, type Ship } from './api.ts';

type Ships = readonly DeepReadonly<Ship>[];

/** `start` — корабли на начало хода, `sailed` — после переходов, `after` — после боёв; `fought` — события встреч. Событие одно на державу и область. */
export function landings(start: Ships, sailed: Ships, after: Ships, fought: readonly GameEvent[]): GameEvent[] {
  const evaded = new Set(fought.filter((e) => e.type === 'navy/evaded').flatMap((e) => (e.data as Evaded).ships));
  const groups = new Map<string, Landing & { ships: LandingShip[] }>();
  for (const { id, owner, kind, mission } of start) {
    const to = mission?.to;
    // Ушёл, сменил задание или войны больше нет: этот корабль высадки уже не держит.
    if (to === undefined || !sailed.some((s) => s.id === id && holdsLanding(s, owner, to))) continue;
    const now = after.find((s) => s.id === id);
    const fate = !now ? 'sunk' : holdsLanding(now, owner, to) && !evaded.has(id) ? 'held' : 'gone';
    const key = `${owner}|${to}`;
    const ships = [...(groups.get(key)?.ships ?? []), { id, holds: SHIPS[kind].holds, fate } as const];
    groups.set(key, { power: owner, province: to, landed: ships.some((s) => s.fate === 'held'), ships });
  }
  return [...groups.values()].map((data) => ({ type: 'navy/landing', data }));
}
