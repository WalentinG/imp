// Руда: старатель разведывает свои клетки, остальным видно только найденное им.
import type { Game, Order, PowerId } from '@imp/rules';
import { distance } from '@imp/rules/board';
import type { Good } from '@imp/rules/content';
import { unitAt, type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { civ, pol } from './parts.ts';

/** Что клетка даст строителю; руда — только разведанная. */
export function goodAt(game: Game, power: PowerId, cell: number): Good | null {
  const { resource, needsSurvey, water } = game.board.cells[cell]!.terrain!;
  if (water || !resource) return null;
  return needsSurvey ? (civ(game).surveys[power]?.[cell] ?? null) : (resource as Good);
}

/** Старатель разведывает, не тратя хода на дорогу (Г15), ближайшую к столице неразведанную клетку. */
export function prospect(game: Game, power: PowerId, explorer: Unit): Order[] {
  const { cells } = game.board;
  const unknown = (c: number): boolean => cells[c]!.terrain!.needsSurvey && civ(game).surveys[power]?.[c] === undefined;
  if (unknown(explorer.cell)) return [{ power, order: 'prospect', unit: explorer.id }];
  const capital = cells[capitalOf(pol(game), power)]!;
  const far = (c: number): number => distance(game.board, cells[c]!, capital);
  const next = cellsOf(game.board, pol(game), power).filter((c) => unknown(c) && !unitAt(civ(game), c)).sort((a, b) => far(a) - far(b) || a - b)[0];
  return next === undefined ? [] : [{ power, order: 'prospect', unit: explorer.id, x: cells[next]!.x, y: cells[next]!.y }];
}
