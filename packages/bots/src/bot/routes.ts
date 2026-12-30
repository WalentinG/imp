// Дорога по земле племени: от порта к ближайшей по срокам клетке, которую стоит связать.
import type { Game, Order, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { roadWork, roadWorkIn } from '@imp/rules/content';
import { unitAt, type Unit } from '@imp/rules/modules/civilians';
import { civ, inNewWorld } from './parts.ts';
import { spares } from './works.ts';

const key = (a: CellId, b: CellId): string => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Первый неготовый участок пути от `hubs` по клеткам `area` к месту, рядом с которым клетка `wanted`. */
export function section(game: Game, hubs: readonly CellId[], area: ReadonlySet<CellId>, wanted: (cell: CellId) => boolean): [from: CellId, to: CellId] | null {
  const { board } = game;
  const done = new Set(civ(game).roads.map(([a, b]) => key(a, b)));
  const best = new Map<CellId, { cost: number; from: CellId | null }>(hubs.map((h) => [h, { cost: 0, from: null }]));
  const queue = [...best.keys()];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    const { cost } = best.get(c)!;
    if (cost > 0 && (wanted(c) || board.cells[c]!.neighbors.some(wanted))) {
      const path = [c];
      for (let back = best.get(c)!.from; back !== null; back = best.get(back)!.from) path.unshift(back);
      const i = path.findIndex((to, n) => n > 0 && !done.has(key(path[n - 1]!, to)));
      return i < 0 ? null : [path[i - 1]!, path[i]!];
    }
    for (const n of board.cells[c]!.neighbors.filter((x) => area.has(x))) {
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
  const { cells } = game.board;
  if (civ(game).works.some((w) => w.kind !== 'survey' && (w.cell === from || (w.cell === to && w.to === from)))) return [];
  if (unit.cell !== from) return unitAt(civ(game), from, power) ? [] : [{ power, order: 'move', unit: unit.id, x: cells[from]!.x, y: cells[from]!.y }];
  return spares(game, power, null, roadWorkIn(cells[from]!.code, cells[to]!.code, inNewWorld(game, from)).cost) ? [{ power, order: 'road', unit: unit.id, x: cells[to]!.x, y: cells[to]!.y }] : [];
}
