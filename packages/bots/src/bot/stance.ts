// Положение державы (Ъ52, Ъ53): одно на ход, его спрашивают все решения. Выводится из партии, памяти нет; признаки — на медленных числах, чтобы положение не скакало.
import type { Game, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { atWar } from '@imp/rules/modules/diplomacy';
import { startingPolitics } from '@imp/rules/modules/politics';
import { doomed } from './empire.ts';
import { foodStock } from './growth.ts';
import { dip, eatersOf, pol, powersOf } from './parts.ts';
import { strengthOf } from './threat.ts';
import { foodIncome } from './works.ts';

export type Stage = 'pit' | 'growth';
/** Ъ53: признаки ямы — в порядке, в котором бот из неё выходит (Ъ54). */
export type Sign = 'capital' | 'land' | 'food';

/** Запаса меньше чем на столько ходов нехватки — голод близко. */
const SOON = 3;

/** Свои области на старте партии: по ним видно, что земля потеряна, хотя памяти у бота нет. */
const starts = new WeakMap<object, Readonly<Record<ProvinceId, string>>>();
export function homelands(game: Game, power: PowerId): ProvinceId[] {
  const { settings } = game.state;
  if (!starts.has(settings)) starts.set(settings, startingPolitics(game.board, settings).owners);
  return Object.entries(starts.get(settings)!).filter(([, owner]) => owner === power).map(([p]) => Number(p));
}

export function signsOf(game: Game, power: PowerId): Sign[] {
  const { owners } = pol(game);
  const foes = powersOf(game).filter((p) => p !== power && atWar(dip(game), power, p));
  const lost = homelands(game, power).some((p) => owners[p] !== power) && foes.some((f) => strengthOf(game, f) >= strengthOf(game, power));
  const gap = eatersOf(game, power) - foodIncome(game, power);
  return [...(doomed(game, power) ? (['capital'] as const) : []), ...(lost ? (['land'] as const) : []), ...(foodStock(game, power) < SOON * gap ? (['food'] as const) : [])];
}

export const stageOf = (game: Game, power: PowerId): Stage => (signsOf(game, power).length ? 'pit' : 'growth');
