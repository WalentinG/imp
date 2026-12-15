// Поле, посчитанное один раз по сетке. Дорогую формулу спрашивают сотни тысяч раз (лес, подлесок, камни, экран),
// поэтому она считается в узлах сетки, а между узлами значение берётся по четырём соседям.

import type { Field } from './contracts.js';

/** Считает поле в узлах сетки (res узлов на клетку) и возвращает быструю замену. За краем карты берётся крайнее значение. */
export function bakeField(fn: Field, cols: number, rows: number, res: number): Field {
  const W = cols * res + 1, H = rows * res + 1, v = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) v[j * W + i] = fn(i / res, j / res);
  return (x, z) => {
    let fx = x * res, fz = z * res;
    if (fx < 0) fx = 0; else if (fx > W - 1) fx = W - 1;
    if (fz < 0) fz = 0; else if (fz > H - 1) fz = H - 1;
    let i = Math.floor(fx), j = Math.floor(fz);
    if (i > W - 2) i = W - 2;
    if (j > H - 2) j = H - 2;
    const tx = fx - i, tz = fz - j, k = j * W + i;
    return (v[k] * (1 - tx) + v[k + 1] * tx) * (1 - tz) + (v[k + W] * (1 - tx) + v[k + W + 1] * tx) * tz;
  };
}
