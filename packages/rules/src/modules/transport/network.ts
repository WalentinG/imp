// Сеть дорог и портов одного владельца: какие клетки она достаёт и с каким уровнем перевозки (П1–П5, П7, П12, Ж6, Ж7, Й29).

import type { DeepReadonly } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { CARRY } from '../../content/index.ts';
import type { CiviliansState } from '../civilians/api.ts';
import type { Way } from './api.ts';

/** Откуда расходятся дороги: порт или место на суше — столица державы, город чужой страны. Уровень у самого места наибольший. */
export interface Hub {
  readonly cell: CellId;
  readonly port: boolean;
}

/**
 * Связь клеток `own`. Дороги считаются только по ним, поэтому захват области на пути рвёт связь сам.
 * Уровень дороги для клетки — `road`. Груз клетки по воде возит порт с лучшим уровнем, при равенстве — тот, что в `hubs` раньше.
 */
export function network(board: Board, land: DeepReadonly<CiviliansState>, own: ReadonlySet<CellId>, hubs: readonly Hub[], road: (cell: CellId) => number): Map<CellId, Way> {
  const result = new Map<CellId, Way>([...own].map((id) => [id, { land: 0, water: 0, port: null }]));
  const around = (id: CellId): CellId[] => [id, ...board.cells[id]!.neighbors].filter((n) => own.has(n));
  /** `port` — порт, который возит; null — по суше. */
  const raise = (cells: Iterable<CellId>, port: CellId | null, level: (cell: CellId) => number): void => {
    for (const id of cells)
      for (const n of around(id)) {
        const way = result.get(n)!;
        if (port === null) way.land = Math.max(way.land, level(n));
        else if (level(n) > way.water) [way.water, way.port] = [level(n), port];
      }
  };

  const next = new Map<CellId, CellId[]>();
  for (const section of land.roads) {
    const a = section[0]!;
    const b = section[1]!;
    if (own.has(a) && own.has(b)) {
      next.set(a, [...(next.get(a) ?? []), b]);
      next.set(b, [...(next.get(b) ?? []), a]);
    }
  }
  /** Клетки дороги, которая без разрывов доходит до `start`. */
  const roadFrom = (start: CellId): CellId[] => {
    const seen = new Set<CellId>();
    const queue = [start];
    for (let id = queue.pop(); id !== undefined; id = queue.pop())
      for (const n of next.get(id) ?? [])
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
    seen.delete(start);
    return [...seen];
  };

  const railed = new Set(land.rails.filter(([a, b]) => own.has(a!) && own.has(b!)).flat());
  for (const { cell, port } of hubs) {
    if (!own.has(cell)) continue;
    const by = port ? cell : null;
    // Рельсы лежат только на дорогах, поэтому путь ищется по дорогам.
    const path = roadFrom(cell);
    raise([cell], by, () => (port ? CARRY.port : CARRY.capital));
    raise(path, by, road);
    raise(path.filter((id) => railed.has(id)), by, () => CARRY.rail);
  }
  return result;
}
