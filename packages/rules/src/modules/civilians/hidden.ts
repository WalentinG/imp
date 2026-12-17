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

/** Карта и настройки за партию не меняются, поэтому клетки Нового Света считаются на них один раз. */
const lands = new WeakMap<Board, WeakMap<Settings, readonly CellId[]>>();

/** Й5: клетки Нового Света по возрастанию номера: суша племён и морские зоны у неё. */
export function newWorldCells(board: Board, settings: Settings): readonly CellId[] {
  let known = lands.get(board);
  if (!known) lands.set(board, (known = new WeakMap()));
  let cells = known.get(settings);
  if (!cells) known.set(settings, (cells = findCells(board, settings)));
  return cells;
}

function findCells(board: Board, settings: Settings): readonly CellId[] {
  const tribes = newWorld(settings);
  if (!tribes.size) return [];
  const { cells } = seaZones(board);
  return [...[...tribes].flatMap((p) => board.provinces.get(p)!.cells), ...[...newShores(board, settings)].flatMap((zone) => cells[zone - 1]!)].sort((a, b) => a - b);
}

/** Закрытое по списку открытых клеток: `explore` не дописывает список, а заменяет его новым. */
const closed = new WeakMap<readonly CellId[], { readonly all: readonly CellId[]; readonly hidden: ReadonlySet<CellId> }>();

/** Й6: что держава ещё не открыла. */
export function hiddenFrom(board: Board, settings: Settings, state: DeepReadonly<CiviliansState>, power: PowerId): ReadonlySet<CellId> {
  const all = newWorldCells(board, settings);
  const seen = state.seen[power] ?? [];
  const known = closed.get(seen);
  if (known?.all === all) return known.hidden;
  const hidden = new Set(all);
  for (const cell of seen) hidden.delete(cell);
  closed.set(seen, { all, hidden });
  return hidden;
}
