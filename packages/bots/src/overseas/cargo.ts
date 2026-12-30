// Что земля даёт державе за ход: еда по суше и по воде и груз, который ждёт трюмов.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, isRich, type Good } from '@imp/rules/content';
import { lotOf, yieldOf } from '@imp/rules/modules/civilians';
import { holdsOf } from '@imp/rules/modules/navy';
import { capitalOf, tribesOnMap } from '@imp/rules/modules/politics';
import { homeGrain, ways, waysIn } from '@imp/rules/modules/transport';
import { civ, minorsOf, nav, pol, tec } from '../first/parts.ts';

const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);

/** Груз по воде: со своей земли — что не увезла дорога, с купленной — богатства. */
export function cargo(game: Game, power: PowerId): Partial<Record<Good, number>> {
  const sum: Partial<Record<Good, number>> = {};
  const add = (good: Good, n: number): void => {
    if (n > 0) sum[good] = (sum[good] ?? 0) + n;
  };
  const parts = [game.board, pol(game), civ(game), tec(game)] as const;
  for (const [cell, { land, water }] of ways(...parts, power)) {
    const made = yieldOf(game.board, civ(game), cell);
    if (made && land < made.amount) add(made.good, Math.min(made.amount - land, water));
  }
  if (Object.values(civ(game).lots).includes(power))
    for (const tribe of minorsOf(game).filter((m) => tribesOnMap(game.state.settings).includes(m)))
      for (const [cell, { water }] of waysIn(...parts, tribe)) {
        const made = lotOf(civ(game), cell) === power ? yieldOf(game.board, civ(game), cell) : null;
        if (made && isRich(made.good)) add(made.good, Math.min(made.amount, water));
      }
  return sum;
}

/** Столько единиц каждой еды возят трюмы, когда её не хватает. */
export const SHIPPED = 6;

/** Приход еды за ход: по суше, рыба (К7) и зерно (П13) столицы и до `SHIPPED` единиц каждой еды по воде. */
export function foodIncome(game: Game, power: PowerId): number {
  const { board } = game;
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const fish = [capital.id, ...capital.neighbors].filter((id) => board.cells[id]!.river || board.cells[id]!.terrain?.water).length;
  const dry = [...ways(board, pol(game), civ(game), tec(game), power)].reduce((sum, [cell, { land }]) => {
    const made = yieldOf(board, civ(game), cell);
    return made && isFood(made.good) ? sum + Math.min(made.amount, land) : sum;
  }, fish + homeGrain(game.state.settings));
  const wet = cargo(game, power);
  return dry + Math.min(holdsOf(nav(game), power), FOODS.reduce((sum, food) => sum + Math.min(SHIPPED, wet[food] ?? 0), 0));
}
