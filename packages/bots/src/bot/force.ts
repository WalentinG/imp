// Сила и исход боя. Чужие полки видны (Ъ5), поэтому бот считает бой той же функцией, что и движок; случай (Ч17) заранее не известен — считается средний бой, а для своей атаки ещё и с запасом (Ъ71).
import type { Game } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { battle, fieldOf, limitsOf, isBroken, type BattleResult, type Regiment, type Roll } from '@imp/rules/modules/army';
import { rulerOf, tribesOnMap } from '@imp/rules/modules/politics';
import { PLAIN_TRIBE, TRIBE_ARMIES, TRIBE_GROWTH } from '@imp/rules/content';
import { fortOf } from '@imp/rules/modules/civilians';
import { gunsOf } from '@imp/rules/modules/technology';
import { arm, civ, pol, regimentsOf, tec } from './parts.ts';

/** С меньшей армией бот просит мира. */
export const WEAK = 3;

export const isFit = (r: Regiment): boolean => !isBroken(r);
export const armyOf = (game: Game, owner: string): Regiment[] => regimentsOf(game, owner).filter(isFit);
/** Ъ72: города племени не видно — не видно и гарнизона. Пустой такая область не бывает: бот считает, что там обычный гарнизон этого племени; ошибся — после боя город открыт (Й50). */
function guessed(game: Game, province: ProvinceId): Regiment[] {
  const tribe = pol(game).owners[province] ?? '';
  if (!tribesOnMap(game.state.settings).includes(tribe) || tribe in pol(game).colonies) return [];
  const { foot, sizes } = TRIBE_ARMIES[tribe] ?? PLAIN_TRIBE;
  const n = sizes[0] + TRIBE_GROWTH.filter((t) => t < game.state.turn).length;
  return Array.from({ length: n }, (_, i) => ({ id: `${tribe}-guess-${i}`, owner: tribe, kind: foot[i % foot.length]!, province, losses: 0, points: 0 }));
}
/** Кто стоит в области, чей бы он ни был. */
export function postedIn(game: Game, province: ProvinceId): Regiment[] {
  const seen = arm(game).filter((r) => r.province === province);
  return seen.length ? seen : guessed(game, province);
}

export function fortIn(game: Game, province: ProvinceId): number {
  const { town } = game.board.provinces.get(province)!;
  return town === null ? 0 : fortOf(civ(game), town);
}

/** Бой за область: с её фортом, пушками её владельца, землёй и высадкой (Ч44, Ч45). */
export const fight = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId, fort = fortIn(game, to), roll?: Roll): BattleResult =>
  battle(attackers, defenders, fort, gunsOf(tec(game), rulerOf(pol(game), to)), roll, { ...fieldOf(game.board, to, attackers), limits: limitsOf(tec(game), attackers[0]?.owner ?? '', rulerOf(pol(game), to)) });
export const wins = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => fight(game, attackers, defenders, to).won;

/** Ъ71, Ъ74: запас на случай, в процентах удара. С ним удачны 96 своих атак из 100, без него — 86; гарнизон держит 95 раз из 100, без него — 80. */
const CARE = 10;
const unlucky: Roll = (blow, attacker) => Math.floor((blow * (attacker ? 100 - CARE : 100 + CARE)) / 100);
const lucky: Roll = (blow, attacker) => unlucky(blow, !attacker);
/** Возьмёт ли область своя армия, даже если случай немного против неё. */
export const careful = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId, fort?: number): BattleResult => fight(game, attackers, defenders, to, fort, unlucky);
export const takes = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => careful(game, attackers, defenders, to).won;
/** Ъ74: может ли враг взять свою область, если случай немного за него. */
export const risks = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => fight(game, attackers, defenders, to, undefined, lucky).won;
