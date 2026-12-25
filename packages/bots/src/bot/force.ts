// Сила и исход боя. Чужие полки видны (Ъ5), поэтому бот считает бой той же функцией, что и движок; случай (Ч17) заранее не известен — считается средний бой, а для своей атаки ещё и с запасом (Ъ71).
import type { Game } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { battle, isBroken, type BattleResult, type Regiment, type Roll } from '@imp/rules/modules/army';
import { fortOf } from '@imp/rules/modules/civilians';
import { gunsOf } from '@imp/rules/modules/technology';
import { arm, civ, pol, regimentsOf, tec } from './parts.ts';

/** С меньшей армией бот просит мира. */
export const WEAK = 3;

export const isFit = (r: Regiment): boolean => !isBroken(r);
export const armyOf = (game: Game, owner: string): Regiment[] => regimentsOf(game, owner).filter(isFit);
/** Кто стоит в области, чей бы он ни был. */
export const postedIn = (game: Game, province: ProvinceId): Regiment[] => arm(game).filter((r) => r.province === province);

export function fortIn(game: Game, province: ProvinceId): number {
  const { town } = game.board.provinces.get(province)!;
  return town === null ? 0 : fortOf(civ(game), town);
}

/** Бой за область: с её фортом и пушками её владельца. */
export const fight = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId, fort = fortIn(game, to), roll?: Roll): BattleResult =>
  battle(attackers, defenders, fort, gunsOf(tec(game), pol(game).owners[to] ?? null), roll);
export const wins = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => fight(game, attackers, defenders, to).won;

/** Ъ71: запас своей атаки, в процентах удара. С ним удачны 96 атак из 100, без него — 86. */
const CARE = 10;
const unlucky: Roll = (blow, attacker) => Math.floor((blow * (attacker ? 100 - CARE : 100 + CARE)) / 100);
/** Возьмёт ли область своя армия, даже если случай немного против неё. */
export const takes = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => fight(game, attackers, defenders, to, undefined, unlucky).won;
