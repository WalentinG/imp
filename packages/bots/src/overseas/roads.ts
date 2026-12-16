// Инженеры: дорога от столицы или чужого порта к ближайшей по срокам клетке, которую стоит связать.
import type { Game, Order, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { roadWork } from '@imp/rules/content';
import { unitAt, type Unit } from '@imp/rules/modules/civilians';
import { civ, shelf } from '../first/parts.ts';
import { spot } from './common.ts';

const key = (a: CellId, b: CellId): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** Дороги состояния множеством: оно одно на состояние. */
const built = new WeakMap<object, Set<string>>();
function laid(game: Game): Set<string> {
  const { roads } = civ(game);
  if (!built.has(roads)) built.set(roads, new Set(roads.map(([a, b]) => key(a!, b!))));
  return built.get(roads)!;
}

/** Первый неготовый участок пути от `hubs` по клеткам `area` к месту, рядом с которым клетка `wanted`. */
export function section(game: Game, hubs: readonly CellId[], area: ReadonlySet<CellId>, wanted: (cell: CellId) => boolean): [from: CellId, to: CellId] | null {
  const { board } = game;
  const done = laid(game);
  const best = new Map<CellId, { cost: number; from: CellId | null }>(hubs.filter((h) => area.has(h)).map((h) => [h, { cost: 0, from: null }]));
  const queue = [...best.keys()];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    const { cost } = best.get(c)!;
    if (cost > 0 && (wanted(c) || board.cells[c]!.neighbors.some(wanted))) {
      const path = [c];
      for (let back = best.get(c)!.from; back !== null; back = best.get(back)!.from) path.unshift(back);
      const i = path.findIndex((to, n) => n > 0 && !done.has(key(path[n - 1]!, to)));
      return [path[i - 1]!, path[i]!];
    }
    for (const n of board.cells[c]!.neighbors) {
      if (!area.has(n)) continue;
      const next = cost + (done.has(key(c, n)) ? 0 : roadWork(board.cells[c]!.code, board.cells[n]!.code).turns);
      if (next >= (best.get(n)?.cost ?? Infinity)) continue;
      best.set(n, { cost: next, from: c });
      queue.push(n);
    }
  }
  return null;
}

/** Приказ инженеру вести этот участок: встать на его начало или строить. */
export function lay(game: Game, power: PowerId, unit: Unit, [from, to]: readonly [CellId, CellId]): Order[] {
  if (civ(game).works.some((w) => (w.cell === from && w.to === to) || (w.cell === to && w.to === from))) return [];
  if (unit.cell !== from) return unitAt(civ(game), from, power) ? [] : [{ power, order: 'move', unit: unit.id, ...spot(game, from) }];
  const { lumber, castIron } = shelf(game, power);
  return lumber >= 1 && castIron >= 1 ? [{ power, order: 'road', unit: unit.id, ...spot(game, to) }] : [];
}
