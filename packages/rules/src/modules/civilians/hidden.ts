// Что от державы скрыто в Новом Свете (Й5, Й6): закрытое — это земля и море Нового Света без открытого ею.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { seaZones, type Board, type CellId, type ZoneId } from '../../board/index.ts';
import type { Settings } from '../../engine/index.ts';
import { newWorld } from '../politics/api.ts';
import type { CiviliansState } from './api.ts';

/** Морские зоны у берегов Нового Света. */
export function newShores(board: Board, settings: Settings): Set<ZoneId> {
  const { zoneOf } = seaZones(board);
  const shores = new Set<ZoneId>();
  for (const province of newWorld(settings))
    for (const id of board.provinces.get(province)!.cells) for (const n of board.cells[id]!.neighbors) if (zoneOf.has(n)) shores.add(zoneOf.get(n)!);
  return shores;
}

/** Й5: клетки Нового Света по возрастанию номера: суша племён и морские зоны у неё. */
export function newWorldCells(board: Board, settings: Settings): CellId[] {
  const lands = newWorld(settings);
  if (!lands.size) return [];
  const { cells } = seaZones(board);
  return [...[...lands].flatMap((p) => board.provinces.get(p)!.cells), ...[...newShores(board, settings)].flatMap((zone) => cells[zone - 1]!)].sort((a, b) => a - b);
}

/** Й6: что держава ещё не открыла. */
export function hiddenFrom(board: Board, settings: Settings, state: DeepReadonly<CiviliansState>, power: PowerId): Set<CellId> {
  const hidden = new Set(newWorldCells(board, settings));
  for (const cell of state.seen[power] ?? []) hidden.delete(cell);
  return hidden;
}
