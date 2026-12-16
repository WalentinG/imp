// Дела за морем: старатель открывает племена, купец покупает землю с богатствами, инженер связывает её с портом, строитель поднимает.
import type { Game, Order, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { RICHES, isRich, landPrice, type Good } from '@imp/rules/content';
import { lotOf, unitAt, type Unit } from '@imp/rules/modules/civilians';
import { missionOf } from '@imp/rules/modules/diplomacy';
import { cellsOf, hostOf } from '@imp/rules/modules/politics';
import { waysIn, type Link, type Way } from '@imp/rules/modules/transport';
import { civ, dip, minorsOf, pol, tec } from '../first/parts.ts';
import { RESERVE, accepted, hidden, knownTribes, money, overseasLand, spot } from './common.ts';
import { lay, section } from './roads.ts';
import { build, goodAt } from './works.ts';

/** Сколько стоит везти единицу: чем дороже богатство, тем раньше за него браться. */
export const richWorth = (good: Good): number => (isRich(good) ? RICHES[good] / 50 : 0);

/** Племена, где держава может покупать и строить: с её посольством и её колонии. */
const hosts = (game: Game, power: PowerId): string[] => minorsOf(game).filter((m) => hostOf(pol(game), m) === power || (knownTribes(game, power).includes(m) && missionOf(dip(game), power, m) === 'embassy'));
const waysOf = (game: Game, power: PowerId): Map<CellId, Way> => new Map(hosts(game, power).flatMap((t) => [...waysIn(game.board, pol(game), civ(game), tec(game), t)]));

/** Старатель за морем: ближайшая открытая клетка, где есть что разведать или рядом закрыто; сперва у друзей. null — дел нет. */
export function explore(game: Game, power: PowerId, unit: Unit): Order[] | null {
  const closed = hidden(game, power);
  const { board } = game;
  const friends = new Set(hosts(game, power));
  const useful = (c: CellId): boolean => (!!board.cells[c]!.terrain!.needsSurvey && civ(game).surveys[power]?.[c] === undefined) || board.cells[c]!.neighbors.some((n) => closed.has(n));
  const rank = (c: CellId): number => Number(friends.has(pol(game).owners[board.cells[c]!.province] ?? '')) * 2 + Number(!!board.cells[c]!.terrain!.needsSurvey);
  const goal = overseasLand(game).filter((c) => !closed.has(c) && c !== unit.cell && useful(c)).sort((a, b) => rank(b) - rank(a) || a - b).find((c) => accepted(game, { power, order: 'move', unit: unit.id, ...spot(game, c) }));
  return goal === undefined ? null : [{ power, order: 'move', unit: unit.id, ...spot(game, goal) }];
}

/** Купец: самое дорогое богатство, с которого есть чем возить, потом остальные. */
export function purchase(game: Game, power: PowerId, unit: Unit): Order[] {
  const ways = waysOf(game, power);
  const offers = [...ways].flatMap(([cell, { water }]) => {
    const good = goodAt(game, power, cell);
    const price = good && isRich(good) && !hidden(game, power).has(cell) && !lotOf(civ(game), cell) ? landPrice(good) : null;
    return price !== null && price <= money(game, power) - RESERVE ? [{ cell, rank: richWorth(good!) + (water ? 100 : 0) }] : [];
  }).sort((a, b) => b.rank - a.rank || a.cell - b.cell);
  const goal = offers.find(({ cell }) => cell === unit.cell || !unitAt(civ(game), cell, power));
  if (!goal) return [];
  return [goal.cell === unit.cell ? { power, order: 'buy', unit: unit.id } : { power, order: 'move', unit: unit.id, ...spot(game, goal.cell) }].filter((o) => accepted(game, o));
}

/** Купленная земля, которую ещё надо связать с портом или поднять. */
export function develop(game: Game, power: PowerId, builders: readonly Unit[], engineers: readonly Unit[]): Order[] {
  const ways = waysOf(game, power);
  const own = [...ways].filter(([cell]) => lotOf(civ(game), cell) === power && isRich(goodAt(game, power, cell) ?? 'money'));
  // Богатствам нужен порт: связь с городом без порта их не вывезет.
  const wet = own.map(([cell, { water }]) => [cell, { land: 0, water } satisfies Link] as const);
  const orders = build(game, power, builders, wet, false, richWorth);
  const dry = new Set(own.filter(([, { water }]) => !water).map(([cell]) => cell));
  for (const unit of engineers)
    for (const tribe of hosts(game, power)) {
      const area = new Set(cellsOf(game.board, pol(game), tribe).filter((c) => !hidden(game, power).has(c)));
      const next = section(game, civ(game).ports.filter((p) => area.has(p)), area, (c) => dry.has(c));
      if (!next) continue;
      orders.push(...lay(game, power, unit, next));
      break;
    }
  return orders;
}

/** Есть ли за морем своя земля. */
export const landed = (game: Game, power: PowerId): boolean => Object.values(civ(game).lots).includes(power);
