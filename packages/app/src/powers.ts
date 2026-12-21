// «Книга», раздел «Державы»: счёт шести держав и то, что о каждой видно всем (Ъ5): полки, корабли, открытые науки. DOM нет.
// Чужие склады, казна и рабочие скрыты (`seenBy`) — их здесь нет. Полки и корабли в закрытых землях Нового Света не видны.
import type { Game, PowerId } from '@imp/rules';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import type { Party } from './party.ts';
import { standing, type PowerStanding } from './standing.ts';

export interface PowerInfo extends PowerStanding {
  readonly me: boolean;
  /** Видимые полки и корабли; у павшей — 0. */
  readonly regiments: number;
  readonly ships: number;
  /** Открытые науки видны всем. */
  readonly sciences: number;
}

export interface Powers {
  readonly needed: number;
  readonly powers: readonly PowerInfo[];
}

/** Порядок: победитель и впереди идущие — по числу областей, павшие в конце. `seen` — из `seenOf(party)`. */
export function powersOf(party: Party, seen: Game): Powers {
  const { needed, powers } = standing(party);
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const { ships } = seen.state.modules[NAVY] as NavyState;
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const of = (id: PowerId): PowerInfo => {
    const p = powers.find((s) => s.id === id)!;
    return { ...p, me: id === party.me, regiments: regiments.filter((r) => r.owner === id).length, ships: ships.filter((s) => s.owner === id).length, sciences: science[id]?.known.length ?? 0 };
  };
  const rank = (p: PowerInfo): number => (p.state === 'fallen' ? -1 : p.held);
  return { needed, powers: powers.map((p) => of(p.id)).sort((a, b) => Number(b.state === 'won') - Number(a.state === 'won') || rank(b) - rank(a)) };
}
