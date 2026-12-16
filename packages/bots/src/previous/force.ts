// Сила и исход боя. Бой без случайности (Ч17), чужие полки видны (Ъ5), поэтому бот считает его заранее той же функцией, что и движок.
import type { Game } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { battle, isBroken, type BattleResult, type Regiment } from '@imp/rules/modules/army';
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
export const fight = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId, fort = fortIn(game, to)): BattleResult =>
  battle(attackers, defenders, fort, gunsOf(tec(game), pol(game).owners[to] ?? null));
export const wins = (game: Game, attackers: readonly Regiment[], defenders: readonly Regiment[], to: ProvinceId): boolean => fight(game, attackers, defenders, to).won;
