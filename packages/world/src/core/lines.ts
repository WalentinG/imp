import { hypot, sq } from './dmath.js';
import type { Point, Polyline } from './contracts.js';

/** Расстояние от точки до ближайшей из ломаных; 99, если ломаных нет. */
export function distToLines(lines: readonly Polyline[], x: number, z: number): number {
  let m = 99;
  for (const L of lines)
    for (let i = 0; i < L.length - 1; i++) {
      const a = L[i], b = L[i + 1], vx = b[0] - a[0], vz = b[1] - a[1];
      let t = ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz);
      t = Math.max(0, Math.min(1, t));
      const d = hypot(x - a[0] - vx * t, z - a[1] - vz * t);
      if (d < m) m = d;
    }
  return m;
}

/** Точки вдоль ломаных с шагом в пятую часть звена. */
export function sampleLines(lines: readonly Polyline[]): Point[] {
  const out: Point[] = [];
  lines.forEach((L) => {
    for (let i = 0; i < L.length - 1; i++)
      for (let t = 0; t < 1; t += 0.2) out.push([L[i][0] + (L[i + 1][0] - L[i][0]) * t, L[i][1] + (L[i + 1][1] - L[i][1]) * t]);
  });
  return out;
}

/**
 * Точки, разложенные по клеткам карты, для быстрого поиска ближайшей. На большой карте точек дорог и рек тысячи,
 * а спрашивают о них сотни тысяч раз.
 */
export class PointGrid {
  private readonly cells = new Map<number, number[]>();
  constructor(points: readonly Point[]) {
    for (const p of points) {
      const key = Math.floor(p[1]) * 4096 + Math.floor(p[0]);
      let cell = this.cells.get(key);
      if (!cell) this.cells.set(key, (cell = []));
      cell.push(p[0], p[1]);
    }
  }
  /** Квадрат расстояния до ближайшей точки не дальше reach клеток; иначе limit. */
  near2(x: number, z: number, reach: number, limit: number): number {
    let m = limit;
    const cx = Math.floor(x), cz = Math.floor(z);
    for (let j = cz - reach; j <= cz + reach; j++)
      for (let i = cx - reach; i <= cx + reach; i++) {
        const cell = this.cells.get(j * 4096 + i);
        if (!cell) continue;
        for (let k = 0; k < cell.length; k += 2) {
          const d = sq(x - cell[k]) + sq(z - cell[k + 1]);
          if (d < m) m = d;
        }
      }
    return m;
  }
}

/** Расстояние до ближайшей из точек; √99, если точек нет. */
export function nearPoint(P: readonly Point[], x: number, z: number): number {
  let m = 99;
  for (const p of P) {
    const d = sq(x - p[0]) + sq(z - p[1]);
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
