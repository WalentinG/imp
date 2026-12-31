// Мерка «учёба»: когда держава открыла науку и воспользовалась ли ею. Чистые функции над партией, без хода партии.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, TECHS, type Good, type TechId, type WorkerLevel } from '@imp/rules/content';
import { fortOf, levelOf } from '@imp/rules/modules/civilians';
import { cellsOf } from '@imp/rules/modules/politics';
import { civ, dip, ind, isMerchant, pol, regimentsOf, shelf, shipsOf } from '../../src/bot/parts.ts';
import { goodAt } from '../../src/bot/prospect.ts';

/** Наука моложе стольких ходов ещё не успела пригодиться: в счёт не идёт. */
export const RIPE = 30;

/** Пользуется ли держава тем, что наука открыла: видом полка и корабля, уровнем клетки, рецептом, обучением, путейцем, фортом, купцом, посольством. Что действует само, то в деле всегда; что лишь ведёт дальше и города, которых боты не улучшают, — никогда. */
export function inUse(game: Game, power: PowerId, id: TechId): boolean {
  const t = TECHS[id];
  if (t.regiment) return regimentsOf(game, power).some((r) => r.kind === t.regiment);
  if (t.ship) return shipsOf(game, power).some((s) => s.kind === t.ship);
  const own = (): number[] => [...cellsOf(game.board, pol(game), power), ...Object.entries(civ(game).lots).flatMap(([cell, owner]) => (owner === power ? [Number(cell)] : []))];
  const goods = Object.entries(t.levels) as [Good, number][];
  if (goods.length) return own().some((cell) => goods.some(([good, level]) => goodAt(game, power, cell) === good && levelOf(civ(game), cell) >= level));
  if (t.recipe) return shelf(game, power)[RECIPES[t.recipe].output] > 0;
  if (t.training) return ind(game).workers[power]![t.training as WorkerLevel].total > 0;
  if (t.rails) return civ(game).rails.some(([cell]) => pol(game).owners[game.board.cells[cell]!.province] === power);
  if (t.fort) return own().some((cell) => fortOf(civ(game), cell) >= t.fort!);
  if (t.merchants) return civ(game).units.some((u) => u.power === power && u.kind === 'merchant');
  if (t.embassies) return Object.values(dip(game).missions[power] ?? {}).includes('embassy');
  if (t.catch) return shipsOf(game, power).some((s) => !isMerchant(s));
  return !!(t.roads || t.guns || t.bids || t.credit || t.discount || t.boost || t.slots || t.cheapAttacks || t.mildWars || t.battleLimit || t.unions);
}

/** Наука со всеми предшественниками. */
const steps = (id: TechId): TechId[] => [id, ...TECHS[id].needs.flatMap(steps)];

/** Купленные впустую: открыты не позже хода `until`, и ни сами, ни то, к чему они вели, в дело не пошли. */
export function wasted(since: Readonly<Partial<Record<TechId, number>>>, used: readonly TechId[], until: number): TechId[] {
  const served = new Set(used.flatMap(steps));
  return (Object.entries(since) as [TechId, number][]).filter(([id, turn]) => turn <= until && !served.has(id)).map(([id]) => id);
}

/** Насколько два набора разные: доля наук, которые есть только в одном из них. */
export function apart(a: readonly string[], b: readonly string[]): number {
  const all = new Set([...a, ...b]);
  return all.size ? [...all].filter((id) => a.includes(id) !== b.includes(id)).length / all.size : 0;
}
