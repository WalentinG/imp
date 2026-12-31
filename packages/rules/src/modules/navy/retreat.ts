// Щ33: куда отходит флот, проигравший бой: в соседнюю зону моря, а не в порт.

import { distance, seaZones, zoneCell, zoneSteps, type Board, type CellId, type ZoneId } from '../../board/index.ts';
import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { atWar, type DiplomacyState } from '../diplomacy/api.ts';
import type { PoliticsState } from '../politics/api.ts';
import { seaCell, type Ship } from './api.ts';
import { might } from './fleets.ts';
import { homeZone } from './route.ts';

/** Где встанет отошедший флот: зона и клетка (Щ51). */
export interface Refuge {
  readonly at: ZoneId;
  readonly spot?: CellId;
}

/**
 * Соседняя зона, где враги слабее всего (лучше — где их нет), из таких — ближняя к своему порту, потом с меньшим номером.
 * Клетка — где уже стоит свой флот, иначе ближняя к месту боя. Соседних зон нет — null.
 */
export function refuge(board: Board, politics: DeepReadonly<PoliticsState>, diplomacy: DeepReadonly<DiplomacyState>, ships: readonly DeepReadonly<Ship>[], power: PowerId, from: { readonly at: ZoneId; readonly spot?: CellId }): Refuge | null {
  const { near, cells } = seaZones(board);
  const gate = homeZone(board, politics, power);
  const zones = near[from.at - 1]!.map((at) => ({
    at,
    danger: might(ships.filter((s) => s.at === at && atWar(diplomacy, power, s.owner))),
    way: (gate === null ? null : zoneSteps(board, at, gate)) ?? board.cells.length,
  }));
  const best = zones.sort((a, b) => a.danger - b.danger || a.way - b.way || a.at - b.at)[0];
  if (!best) return null;
  const { at } = best;
  const friend = ships.find((s) => s.owner === power && s.at === at);
  const old = board.cells[seaCell(board, from)]!;
  const far = (id: CellId): number => distance(board, board.cells[id]!, old);
  const cell = friend ? seaCell(board, { at, ...(friend.spot !== undefined && { spot: friend.spot }) }) : cells[at - 1]!.reduce((a, b) => (far(b) < far(a) ? b : a));
  return cell === zoneCell(board, at) ? { at } : { at, spot: cell };
}
