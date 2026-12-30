// Ч47: сколько полков стороны выходит в бой и кто именно; прочие ждут в запасе.

import { BATTLE_LIMIT, GUN_SHARE, REGIMENTS } from '../../content/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { battleLimit, type TechnologyState } from '../technology/api.ts';
import { isBroken, medalsOf, strengthOf } from './api.ts';
import type { Fighter } from './pieces.ts';

/** Предел полков у сторон одного боя. */
export interface Limits {
  readonly attacker: number;
  readonly defender: number;
}

export const EQUAL: Limits = { attacker: BATTLE_LIMIT, defender: BATTLE_LIMIT };

/** Предел сторон по их наукам; у страны, племени и ничьей области (null) — обычный. */
export const limitsOf = (science: DeepReadonly<TechnologyState>, attacker: string, defender: string | null): Limits => ({ attacker: battleLimit(science, attacker), defender: battleLimit(science, defender) });

/** Мощь полка: (огонь + удар) × сила, как на экране. */
const might = ({ kind, losses, points }: Fighter): number => (REGIMENTS[kind].fire + REGIMENTS[kind].melee) * strengthOf(losses, medalsOf(points));

/** Кто выходит в бой: сильнейшие орудия, но не больше половины мест, остальные места — сильнейшим прочим полкам; прочих не хватило — снова орудиям. Разбитые не в счёт (Ч16), порядок списка прежний. */
export function deployed<F extends Fighter>(side: readonly F[], limit: number): F[] {
  const fit = side.filter((f) => !isBroken(f));
  if (fit.length <= limit) return fit;
  const best = [...fit].sort((a, b) => might(b) - might(a));
  const gun = (f: Fighter): boolean => REGIMENTS[f.kind].arm.endsWith('Artillery');
  const [guns, others] = [best.filter(gun), best.filter((f) => !gun(f))];
  const places = Math.max(Math.floor(limit * GUN_SHARE), limit - others.length);
  const chosen = new Set([...guns.slice(0, places), ...others].slice(0, limit));
  return fit.filter((f) => chosen.has(f));
}
