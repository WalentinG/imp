// Земля схемы: считается один раз из сетки и больше не меняется (контракт генератора, «Земля один раз»).
import type { Grid } from '@imp/rules';
import { borderRuns, cellCenter, provinceNumber, squareCenter, type Point, type Seg } from './layout.ts';
import { TERRAIN } from './terrain.ts';

export interface Land {
  readonly w: number;
  readonly h: number;
  /** Код вида клетки, по рядам: y * w + x. */
  readonly codes: readonly string[];
  /** Номер области клетки, 0 — нет. */
  readonly province: readonly number[];
  /** Сетка мелких квадратов: `cols × rows`, столбец c — это квадрат i = c − 1 контракта. */
  readonly cols: number;
  readonly rows: number;
  /** Клетка квадрата или −1 за краем. */
  readonly squareCell: readonly number[];
  readonly squareProvince: readonly number[];
  readonly coast: readonly Seg[];
  /** Границы областей; по морю не идут. */
  readonly borders: readonly Seg[];
  readonly rivers: readonly (readonly Point[])[];
}

type Path = readonly (readonly [number, number])[];

function assertGrid(grid: Grid): void {
  const fail = (what: string): never => {
    throw new Error(`Grid v1: ${what}`);
  };
  if (grid.version !== 1 || grid.layout !== 'staggered') fail('нужны version 1 и layout "staggered"');
  if (!Array.isArray(grid.cells) || grid.cells.length !== grid.h || grid.cells.some((row) => row.length !== grid.w)) fail(`cells — ${grid.h} строк по ${grid.w} знаков`);
  grid.cells.forEach((row, y) => [...row].forEach((code, x) => TERRAIN[code] ?? fail(`неизвестный вид клетки «${code}» в (${x}, ${y})`)));
}

export function buildLand(grid: Grid): Land {
  assertGrid(grid);
  const { w, h } = grid;
  const codes = grid.cells.flatMap((row) => [...row]);
  const cols = 2 * w + 2;
  const rows = 2 * h;
  const squares = grid.provinceSquares as readonly string[] | undefined;
  const squareCell: number[] = [];
  const squareProvince: number[] = [];
  for (let j = 0; j < rows; j++)
    for (let c = 0; c < cols; c++) {
      const y = j >> 1;
      const x = Math.floor((c - (y & 1)) / 2);
      const inside = x >= 0 && x < w;
      squareCell.push(inside ? y * w + x : -1);
      squareProvince.push(!inside ? 0 : provinceNumber(squares ? squares[j]?.[c - 1] : grid.provinces?.[y]?.[x]));
    }
  // Область клетки: из `provinces`, а без него — по первому её квадрату.
  const province = codes.map((_, id) => (grid.provinces ? provinceNumber(grid.provinces[Math.floor(id / w)]?.[id % w]) : squareProvince[squareCell.indexOf(id)] ?? 0));
  const isLand = (square: number): boolean => squareCell[square]! >= 0 && codes[squareCell[square]!] !== '~';
  const coast = borderRuns(cols, rows, (a, b) => (isLand(a) !== isLand(b) ? 'c' : '')).get('c') ?? [];
  const borders = borderRuns(cols, rows, (a, b) => (squareProvince[a] && squareProvince[b] && squareProvince[a] !== squareProvince[b] ? 'p' : '')).get('p') ?? [];
  const bySquares = grid.riverSquares as readonly Path[] | undefined;
  const rivers = bySquares ? bySquares.map((path) => path.map(([i, j]) => squareCenter(i, j))) : (grid.rivers ?? []).map((path) => path.map(([x, y]) => cellCenter(x, y)));
  return { w, h, codes, province, cols, rows, squareCell, squareProvince, coast, borders, rivers };
}
