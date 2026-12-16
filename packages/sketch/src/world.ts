// Мир схемы: земля (один раз) и игровые слои поверх. Вызовы — те же, что у @imp/atlas.
import type { BoardView, Grid } from '@imp/rules';
import { buildLand, type Land } from './land.ts';

export interface World {
  readonly grid: Grid;
  /** Только читать. */
  readonly land: Land;
  /** Игровые слои: снимок `board` контракта (docs/board-contract.md, раздел 4). */
  board: BoardView;
}

const EMPTY: BoardView = { hidden: [], levels: {}, towns: [], roads: [], rails: [], ports: [], forts: [], armies: [], fleets: [], units: [], owners: {}, colonies: {}, lots: [], deposits: {}, works: [] };

/** Игровые слои, записанные прямо в сетке: снимок можно целиком подставить в Grid. */
function boardOf(grid: Grid): BoardView {
  const board = structuredClone(EMPTY) as unknown as Record<string, unknown>;
  for (const field of Object.keys(EMPTY)) if (grid[field] !== undefined) board[field] = structuredClone(grid[field]);
  return board as unknown as BoardView;
}

/** Чистая функция: одинаковая сетка даёт одинаковый мир. */
export function generateWorld(grid: Grid): World {
  return { grid, land: buildLand(grid), board: boardOf(grid) };
}

/** Заменяет все игровые слои снимком движка (`viewFor`). Землю не трогает. */
export function setBoard(world: World, board: BoardView): void {
  world.board = structuredClone(board);
}

const at = <T extends { x: number; y: number }>(list: readonly T[], x: number, y: number): T[] => list.filter((item) => item.x !== x || item.y !== y);
const sameSection = (a: readonly number[], x: number, y: number, u: number, v: number): boolean =>
  (a[0] === x && a[1] === y && a[2] === u && a[3] === v) || (a[0] === u && a[1] === v && a[2] === x && a[3] === y);

/** Уровень постройки 0–4; ноль убирает постройку. */
export function setBuilding(world: World, x: number, y: number, level: number): void {
  if (level > 0) world.board.levels[`${x},${y}`] = level;
  else delete world.board.levels[`${x},${y}`];
}

export function setCity(world: World, x: number, y: number, town: Omit<BoardView['towns'][number], 'x' | 'y'> | null): void {
  world.board.towns = at(world.board.towns, x, y);
  if (town) world.board.towns.push({ ...town, x, y });
}

/** Участок между соседними клетками; порядок концов не важен. `rail` — рельсы вместо дороги. */
export function setRoad(world: World, x: number, y: number, u: number, v: number, on: boolean, rail = false): void {
  const field = rail ? 'rails' : 'roads';
  world.board[field] = world.board[field].filter((road) => !sameSection(road, x, y, u, v));
  if (on) world.board[field].push([x, y, u, v]);
}

export function setPort(world: World, x: number, y: number, on: boolean): void {
  world.board.ports = at(world.board.ports, x, y);
  if (on) world.board.ports.push({ x, y });
}

export function setFort(world: World, x: number, y: number, on: boolean, level = 1): void {
  world.board.forts = at(world.board.forts, x, y);
  if (on && level > 0) world.board.forts.push({ x, y, level });
}
