// Ь52: океан. Морская зона — вода, ближайшая к одной области, поэтому его ширину держат ряды скал: вокруг каждого ряда своя зона от края до края карты.
import { buildBoard, zoneSteps } from '@imp/rules/board';
import { ALL, H, NEW, OLD, Refusal, W, type CellId, type Cells } from './field.ts';
import { shuffled, type Random } from './random.ts';
import { shoresOf } from './sail.ts';

/** Рядов скал — столько же зон. */
export const OCEAN = 8;
/** Скал в ряду. */
const ROCKS = 4;
const STEP = (OLD - NEW) / OCEAN;
/** На столько строк сетка скал отходит от ровной в обе стороны. */
const SWAY = 2;
const TRIES = 20;

/** Скалы ряда `i` на строках `lines`, чуть в сторону от ровного столбца. */
const rowOf = (random: Random, i: number, lines: readonly number[]): CellId[] => lines.map((y) => y * W + NEW + STEP * i + 1 + Math.floor(random() * (STEP - 1)));

/** Сколько зон от берегов Старого Света до берегов Нового, если плыть кратчайшим путём. */
function width(rocks: readonly (readonly CellId[])[], west: Cells, east: Cells): number {
  const [NEAR, FAR] = [1, 2];
  const rowAt = new Map(rocks.flatMap((row, i) => row.map((id) => [id, FAR + 1 + i] as const)));
  const lines = (sign: (id: CellId) => string): string[] => Array.from({ length: H }, (_, y) => ALL.slice(y * W, (y + 1) * W).map(sign).join(''));
  const board = buildBoard({
    version: 1, layout: 'staggered', w: W, h: H, seed: 0,
    cells: lines((id) => (rowAt.has(id) ? 'M' : west.has(id) || east.has(id) ? '.' : '~')),
    provinces: lines((id) => (rowAt.get(id) ?? (east.has(id) ? NEAR : west.has(id) ? FAR : 0)).toString(36)),
  });
  const shores = shoresOf(board, FAR);
  return Math.min(...shoresOf(board, NEAR).flatMap((from) => shores.map((to) => zoneSteps(board, from, to) ?? Infinity)));
}

/** Скалы каждого из `tribes` племён: у восьми — по ряду, у прочих пусто. `west` и `east` — суша двух светов. */
export function makeRocks(random: Random, tribes: number, west: Cells, east: Cells): CellId[][] {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    // Строки у всех рядов одни: стоит одной скале уйти со своей строки, и зоны через ряд соприкоснутся.
    const lines = Array.from({ length: ROCKS }, (_, j) => Math.floor(((j + 0.5) * H) / ROCKS) + Math.floor(random() * (2 * SWAY + 1)) - SWAY);
    const rows = Array.from({ length: OCEAN }, (_, i) => rowOf(random, i, lines));
    if (width(rows, west, east) > OCEAN) return shuffled(random, [...rows, ...Array.from({ length: tribes - OCEAN }, (): CellId[] => [])]);
  }
  throw new Refusal('скалы не удержали океан');
}
