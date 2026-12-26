// Куда полк дойдёт за ход и каким путём.
import { neighbors } from './hex.ts';
import { specOf, type Battle, type Ground, type Unit } from './types.ts';

/** Цена входа в клетку; стена непроходима. */
export const COST: Readonly<Record<Ground, number>> = { open: 1, crops: 1, woods: 2, hill: 2, breach: 2, wall: Infinity };

export interface Reach {
  /** Клетка → сколько очков хода уйдёт. Своя клетка — 0. */
  readonly cost: Map<number, number>;
  readonly prev: Map<number, number>;
}

const onField = (u: Unit): boolean => u.fate === 'ok' || u.fate === 'broken';

/** Кто стоит в клетке. */
export const unitAt = (b: Battle, cell: number): Unit | undefined => b.units.find((u) => u.at === cell && onField(u));

/** Все клетки в пределах `mp`. Сквозь своих идти можно, встать на них — нет; чужие закрывают путь. */
export function reachOf(b: Battle, u: Unit, mp = u.mp): Reach {
  const cost = new Map<number, number>([[u.at, 0]]);
  const prev = new Map<number, number>();
  const busy = new Map<number, Unit>();
  for (const x of b.units) if (onField(x) && x !== u) busy.set(x.at, x);
  const queue = [u.at];
  while (queue.length) {
    queue.sort((a, c) => cost.get(a)! - cost.get(c)!);
    const cell = queue.shift()!;
    for (const next of neighbors(b.w, b.h, cell)) {
      const other = busy.get(next);
      if (other && other.side !== u.side) continue;
      const total = cost.get(cell)! + COST[b.ground[next]!];
      if (total > mp || total >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, total);
      prev.set(next, cell);
      queue.push(next);
    }
  }
  for (const cell of busy.keys()) cost.delete(cell);
  return { cost, prev };
}

export function pathTo(reach: Reach, to: number): number[] {
  const path = [to];
  while (reach.prev.has(path[0]!)) path.unshift(reach.prev.get(path[0]!)!);
  return path.slice(1);
}

/** Может ли полк ходить сейчас. */
export const canMove = (b: Battle, u: Unit): boolean => u.fate === 'ok' && !u.gun && !u.acted && !u.done && u.side === b.side && !b.over && specOf(b, u).speed > 0;
