// Где нельзя ставить природные объекты: у дорог, в русле, вплотную к постройкам.
// Общий помощник для леса, подлеска и камней, чтобы все считали запреты одинаково.

import type { Built, Polyline } from './contracts.js';
import { hypot } from './dmath.js';
import { PointGrid, sampleLines } from './lines.js';

export interface Exclusion {
  /** Расстояние до ближайшей дороги в клетках. Точное в пределах клетки; дальше возвращается √99. */
  roadDist(x: number, z: number): number;
  /** Расстояние до ближайшей реки в клетках. Точное в пределах клетки; дальше возвращается √99. */
  riverDist(x: number, z: number): number;
  /** Точка ближе k радиусов к какой-нибудь постройке. */
  nearBuilt(x: number, z: number, k: number): boolean;
  /** Постройки: [x, z, радиус]. */
  built: readonly (readonly [number, number, number])[];
  /** Постройки, чей просвет может дотянуться до точки. */
  builtNear(x: number, z: number): readonly (readonly [number, number, number])[];
}

const NONE: [number, number, number][] = [];

export function makeExclusion(roads: readonly Polyline[], rivers: readonly Polyline[], placements: readonly Built[]): Exclusion {
  const line = new PointGrid(sampleLines(roads)), rv = new PointGrid(sampleLines(rivers));
  // постройки по клеткам: в каждой клетке те, чей просвет может до неё дотянуться
  const cells = new Map<number, [number, number, number][]>();
  const built = placements.filter((p) => p.solid).map((p): [number, number, number] => [p.x, p.z - 0.2, Math.max(0.45, p.width * 0.6)]);
  for (const f of built) {
    const r = Math.ceil(f[2] * 1.3 + 1);
    for (let j = Math.floor(f[1]) - r; j <= Math.floor(f[1]) + r; j++) for (let i = Math.floor(f[0]) - r; i <= Math.floor(f[0]) + r; i++) {
      const key = j * 4096 + i;
      let cell = cells.get(key);
      if (!cell) cells.set(key, (cell = []));
      cell.push(f);
    }
  }
  return {
    roadDist: (x, z) => { const d = line.near2(x, z, 1, 99); return Math.sqrt(d < 1 ? d : 99); },
    riverDist: (x, z) => { const d = rv.near2(x, z, 1, 99); return Math.sqrt(d < 1 ? d : 99); },
    nearBuilt: (x, z, k) => (cells.get(Math.floor(z) * 4096 + Math.floor(x)) || NONE).some((f) => hypot(x - f[0], (z - f[1]) * 1.4) < f[2] * k),
    builtNear: (x, z) => cells.get(Math.floor(z) * 4096 + Math.floor(x)) || NONE,
    built,
  };
}
