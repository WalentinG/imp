// Сетка без закрытых клеток: схема рисует берег, реки и границы областей и там, где они касаются закрытого. DOM здесь нет.
import type { Grid } from '@imp/rules';

type Path = readonly (readonly [number, number])[];

/** Закрытые клетки становятся морем без области, реки на них обрываются. `hidden` — из снимка: `"x,y"`. */
export function maskGrid(grid: Grid, hidden: readonly string[]): Grid {
  if (!hidden.length) return grid;
  const closed = new Set(hidden);
  const at = (x: number, y: number): boolean => closed.has(`${x},${y}`);
  /** Мелкий квадрат (i, j) лежит в клетке ряда j / 2; нечётные ряды сдвинуты на квадрат. */
  const square = (i: number, j: number): boolean => at(Math.floor((i + 1 - ((j >> 1) & 1)) / 2), j >> 1);
  const rows = (lines: readonly string[], sign: string, shut: (x: number, y: number) => boolean): string[] => lines.map((line, y) => [...line].map((c, x) => (shut(x, y) ? sign : c)).join(''));
  const cut = (paths: readonly Path[], shut: (x: number, y: number) => boolean): Path[] =>
    paths.flatMap((path) => {
      const parts: (readonly [number, number])[][] = [[]];
      for (const point of path) shut(point[0], point[1]) ? parts.push([]) : parts.at(-1)!.push(point);
      return parts.filter((part) => part.length > 1);
    });
  const { provinces, rivers, provinceSquares, riverSquares } = grid as Grid & { provinceSquares?: readonly string[]; riverSquares?: readonly Path[] };
  return {
    ...grid,
    cells: rows(grid.cells, '~', at),
    ...(provinces && { provinces: rows(provinces, '0', at) }),
    ...(rivers && { rivers: cut(rivers, at) }),
    ...(provinceSquares && { provinceSquares: rows(provinceSquares, '0', square) }),
    ...(riverSquares && { riverSquares: cut(riverSquares, square) }),
  };
}
