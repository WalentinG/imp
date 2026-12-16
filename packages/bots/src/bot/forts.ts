// Форты (Ъ14): уровень 1 — в каждой области с городом, уровень 2 — на границе и у берега. Строит инженер.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { FORT_WORK } from '@imp/rules/content';
import { unitAt, type Unit } from '@imp/rules/modules/civilians';
import { fortCap } from '@imp/rules/modules/technology';
import { fortIn } from './force.ts';
import { byWorth } from './garrison.ts';
import { affords, civ, neighboursOf, pol, tec } from './parts.ts';
import { shoreOf } from './threat.ts';

/** На границе с чужими или у моря. */
const exposed = (game: Game, power: PowerId, p: ProvinceId): boolean => shoreOf(game, p) !== null || neighboursOf(game.board, p).some((n) => (pol(game).owners[n] ?? power) !== power);

/** Куда инженеру идти или что строить; пусто — форты в порядке, не хватает материалов или науки. */
export function fortify(game: Game, power: PowerId, engineer: Unit): Order[] {
  const { board } = game;
  const wants = (p: ProvinceId): number => (board.provinces.get(p)!.town === null ? 0 : Math.min(exposed(game, power, p) ? 2 : 1, fortCap(tec(game), power)));
  // Сперва везде первый уровень, потом второй.
  const weak = byWorth(game, power)
    .filter((p) => fortIn(game, p) < wants(p) && affords(game, power, FORT_WORK[fortIn(game, p) + 1]!.cost))
    .sort((a, b) => fortIn(game, a) - fortIn(game, b));
  for (const p of weak) {
    const town = board.provinces.get(p)!.town!;
    if (engineer.cell === town) return [{ power, order: 'fort', unit: engineer.id }];
    if (!unitAt(civ(game), town)) return [{ power, order: 'move', unit: engineer.id, x: board.cells[town]!.x, y: board.cells[town]!.y }];
  }
  return [];
}
