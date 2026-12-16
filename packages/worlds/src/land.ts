// Ь7: суша. Материк растёт из середины: каждый раз берётся самая высокая клетка у его берега, поэтому он всегда один.
import { ALL, H, NEIGHBORS, W, distances, xy, type CellId, type Cells } from './field.ts';
import type { Random } from './random.ts';

export const LAND = 720;
/** Сколько рядов у края карты всегда море. */
const MARGIN = 2;

/** Плавный шум: случайные высоты в узлах через `step` клеток, между узлами — переход. */
function noise(random: Random, step: number): (x: number, y: number) => number {
  const columns = Math.ceil(W / step) + 2;
  const knots = Array.from({ length: columns * (Math.ceil(H / step) + 2) }, random);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x / step);
    const j = Math.floor(y / step);
    const u = ease(x / step - i);
    const at = (row: number): number => knots[row * columns + i]! * (1 - u) + knots[row * columns + i + 1]! * u;
    const v = ease(y / step - j);
    return at(j) * (1 - v) + at(j + 1) * v;
  };
}

/** Высота клетки: шум минус удаление от середины. */
function heights(random: Random): number[] {
  const layers = [[9, 1], [4, 0.6], [2, 0.25]].map(([step, weight]) => ({ at: noise(random, step!), weight: weight! }));
  return ALL.map((id) => {
    const [x, y] = xy(id);
    const dx = (x + (y & 1) / 2) / W - 0.5;
    const dy = y / H - 0.5;
    return layers.reduce((sum, { at, weight }) => sum + at(x + (y & 1) / 2, y) * weight, 0) - 5 * (dx * dx + dy * dy);
  });
}

export function makeLand(random: Random): Cells {
  const height = heights(random);
  const inside = (id: CellId): boolean => {
    const [x, y] = xy(id);
    return x >= MARGIN && x < W - MARGIN && y >= MARGIN && y < H - MARGIN;
  };
  const land = new Set<CellId>();
  const shore = new Set([Math.floor(H / 2) * W + W / 2]);
  while (land.size < LAND) {
    const top = [...shore].reduce((a, b) => (height[b]! > height[a]! ? b : a));
    shore.delete(top);
    land.add(top);
    for (const n of NEIGHBORS[top]!) if (inside(n) && !land.has(n)) shore.add(n);
  }
  // Озёр нет: вода, до которой не дойти от угла карты, становится сушей.
  const sea = distances(new Set(ALL.filter((id) => !land.has(id))), 0);
  return new Set(ALL.filter((id) => !sea.has(id)));
}
