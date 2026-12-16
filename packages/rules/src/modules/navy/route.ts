// Куда и за сколько шагов плывёт флот (Щ18): домашний порт — тоже зона, выйти из него или войти в него — один шаг.

import { cellAt, portZone, seaZones, zoneSteps, type Board, type ZoneId } from '../../board/index.ts';
import { SHIPS } from '../../content/index.ts';
import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { POLITICS, capitalOf, type PoliticsState } from '../politics/api.ts';
import type { Place, Ship } from './api.ts';

/** Скорость флота — ход самого медленного корабля. */
export const speedOf = (ships: readonly DeepReadonly<Ship>[]): number => Math.min(...ships.map((s) => SHIPS[s.kind].speed));

/** Зона порта столицы державы: сюда выходят из дома и отсюда входят. */
export const homeZone = (board: Board, politics: DeepReadonly<PoliticsState>, power: PowerId): ZoneId | null => portZone(board, capitalOf(politics, power));

/** Щ18: сколько шагов из одного места в другое; null — не добраться. */
export function stepsBetween(board: Board, politics: DeepReadonly<PoliticsState>, power: PowerId, from: Place, to: Place): number | null {
  if (from === to) return 0;
  const gate = homeZone(board, politics, power);
  if (gate === null) return null;
  const sea = (a: ZoneId, b: ZoneId): number | null => zoneSteps(board, a, b);
  if (from === 'home') return to === 'home' ? 0 : step(sea(gate, to));
  if (to === 'home') return step(sea(from, gate));
  return sea(from, to);
}
const step = (n: number | null): number | null => (n === null ? null : n + 1);

/** Приказ `sail`: `to` — клетка моря `[x, y]`; зона клетки, null — не море. */
export function zoneAt(board: Board, to: unknown): ZoneId | null {
  if (!Array.isArray(to) || to.length !== 2 || !to.every(Number.isInteger)) return null;
  const cell = cellAt(board, to[0] as number, to[1] as number);
  return (cell && seaZones(board).zoneOf.get(cell.id)) || null;
}
