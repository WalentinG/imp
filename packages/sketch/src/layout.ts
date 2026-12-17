// Раскладка Grid v1 «кирпичом». Все размеры — в клетках: 1 — сторона клетки.

const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ';

/** Номер области по знаку строки `provinces`; 0 — нет области. */
export const provinceNumber = (sign: string | undefined): number => Math.max(0, SIGNS.indexOf(sign ?? '0'));

export const keyOf = (x: number, y: number): string => `${x},${y}`;

export type Point = readonly [number, number];

/** Левый край клетки: нечётный ряд сдвинут на полклетки вправо. */
export const cellLeft = (x: number, y: number): number => x + (y & 1) / 2;
export const cellCenter = (x: number, y: number): Point => [cellLeft(x, y) + 0.5, y + 0.5];
/** Центр мелкого квадрата (i, j) контракта. */
export const squareCenter = (i: number, j: number): Point => [(i + 1.5) / 2, (j + 0.5) / 2];

/** Отрезок границы между двумя квадратами; `vertical` — идёт сверху вниз. */
export interface Seg {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly vertical: boolean;
}

/**
 * Границы на ровной сетке квадратов `cols × rows` со стороной в полклетки.
 * `sign(a, b)` — знак границы между соседними квадратами (a левее или выше b), пустой — границы нет.
 * Идущие подряд отрезки с одним знаком склеены.
 */
export function borderRuns(cols: number, rows: number, sign: (a: number, b: number) => string): Map<string, Seg[]> {
  const out = new Map<string, Seg[]>();
  const pass = (outer: number, inner: number, vertical: boolean): void => {
    for (let o = 0; o < outer - 1; o++) {
      let from = 0;
      let last = '';
      for (let i = 0; i <= inner; i++) {
        const a = vertical ? i * cols + o : o * cols + i;
        const now = i < inner ? sign(a, vertical ? a + 1 : a + cols) : '';
        if (now === last) continue;
        if (last) {
          const line = (o + 1) / 2;
          const seg: Seg = vertical ? { x1: line, y1: from / 2, x2: line, y2: i / 2, vertical } : { x1: from / 2, y1: line, x2: i / 2, y2: line, vertical };
          out.set(last, [...(out.get(last) ?? []), seg]);
        }
        from = i;
        last = now;
      }
    }
  };
  pass(cols, rows, true);
  pass(rows, cols, false);
  return out;
}
