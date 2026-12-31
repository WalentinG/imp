// Ъ120: железные дороги. Рельсы кладут поверх дорог (Ж2): клетка рельсов и шесть соседних возят с уровнем 4 (Ж6), и поля у дороги можно поднимать выше второго.
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import { distance, type CellId } from '@imp/rules/board';
import { CARRY, FOODS, RAIL_WORK, UNIT_COST, type Bundle, type Good } from '@imp/rules/content';
import { levelOf, unitAt, type Unit } from '@imp/rules/modules/civilians';
import { levelCap, railTerrain } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { FLOOR } from './purse.ts';
import { affords, civ, linksOf, shelf, tec } from './parts.ts';
import { goodAt } from './prospect.ts';

/** Участок, который прибавит меньше этого, рельсов не стоит. */
const WORTH = 2;
/** Столько стали бот держит на рельсы, пока есть что класть. */
const STEEL = 2;
/** Еда вдвое дороже прочего: её не купить. */
const weight = (good: Good): number => ((FOODS as readonly Good[]).includes(good) ? 2 : 1);

export interface Rails {
  readonly orders: Order[];
  /** Что уйдёт со склада в этот ход. */
  readonly cost: Bundle;
  /** Что держать на рельсы и путейца. */
  readonly goal: Lots;
}

/** Сколько перевозки прибавят рельсы на клетке: по её соседям, которым нынешняя дорога мала. */
function gain(game: Game, power: PowerId, cell: CellId, railed: ReadonlySet<CellId>): number {
  const { cells } = game.board;
  const links = linksOf(game, power);
  if (railed.has(cell)) return 0;
  return [cell, ...cells[cell]!.neighbors].reduce((sum, c) => {
    const good = links.has(c) ? goodAt(game, power, c) : null;
    if (!good) return sum;
    const top = Math.min(CARRY.rail, cells[c]!.terrain!.maxLevel, Math.max(levelOf(civ(game), c), levelCap(tec(game), power, good)));
    return sum + weight(good) * Math.max(0, top - links.get(c)!.land);
  }, 0);
}

/** Лучший участок дороги под рельсы: оба конца на открытой местности и связаны со столицей; null — класть нечего. */
function section(game: Game, power: PowerId, near?: CellId): [CellId, CellId] | null {
  const { cells } = game.board;
  const open = railTerrain(tec(game), power);
  const links = linksOf(game, power);
  const key = (a: CellId, b: CellId): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const laid = new Set(civ(game).rails.map(([a, b]) => key(a, b)));
  const railed = new Set(civ(game).rails.flat());
  const far = (c: CellId): number => (near === undefined ? 0 : distance(game.board, cells[c]!, cells[near]!));
  const best = civ(game).roads
    .filter(([a, b]) => !laid.has(key(a, b)) && [a, b].every((c) => (links.get(c)?.land ?? 0) > 0 && open.includes(cells[c]!.code)))
    .map(([a, b]) => ({ a, b, worth: gain(game, power, a, railed) + gain(game, power, b, railed) }))
    .filter(({ worth }) => worth >= WORTH)
    .sort((x, y) => y.worth - x.worth || Math.min(far(x.a), far(x.b)) - Math.min(far(y.a), far(y.b)) || x.a - y.a || x.b - y.b)[0];
  return best ? [best.a, best.b] : null;
}

const spot = (game: Game, cell: CellId): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });

/** Путеец кладёт самый полезный участок; нет путейца — бот нанимает его, когда есть сталь на первый участок. */
export function rails(game: Game, power: PowerId): Rails {
  const none: Rails = { orders: [], cost: {}, goal: {} };
  if (!railTerrain(tec(game), power).length) return none;
  const units = civ(game).units.filter((u) => u.power === power && u.kind === 'railBuilder');
  const free = units.find((u: Unit) => !civ(game).works.some((w) => w.unit === u.id));
  const next = section(game, power, free?.cell);
  if (!next) return none;
  const goal: Lots = { steel: STEEL, lumber: STEEL };
  if (!units.length) {
    const order: Order = { power, order: 'hire', kind: 'railBuilder' };
    if (!affords(game, power, RAIL_WORK.cost) || shelf(game, power).money < UNIT_COST.money! + FLOOR) return { ...none, goal };
    return validate(game, order).ok ? { orders: [order], cost: UNIT_COST, goal } : { ...none, goal: { ...goal, paper: UNIT_COST.paper! } };
  }
  if (!free) return { ...none, goal };
  const [a, b] = next;
  const at = free.cell === a ? b : free.cell === b ? a : null;
  if (at === null) return unitAt(civ(game), a, power) ? { ...none, goal } : { orders: [{ power, order: 'move', unit: free.id, ...spot(game, a) }], cost: {}, goal };
  const order: Order = { power, order: 'rail', unit: free.id, ...spot(game, at) };
  return validate(game, order).ok ? { orders: [order], cost: RAIL_WORK.cost, goal } : { ...none, goal };
}
