// Земля карты-атласа по точкам: сглаженный берег, чья точка, как далеко до границы и до закрытого края. Одни числа, DOM нет; краски — atlasPaint.ts.
import type { Sheet } from './atlasCells.ts';

export interface AtlasLand {
  readonly width: number;
  readonly height: number;
  /** Сторона клетки в точках: от неё все толщины. */
  readonly side: number;
  /** Владельцы земли; `own` — номер владельца в точке, −1 — море. */
  readonly owners: readonly string[];
  readonly own: Int16Array;
  /** Точек до ближайшей чужой земли, моря или берега. */
  readonly near: Float32Array;
  /** 1 — граница областей. */
  readonly seam: Uint8Array;
  /** 0…255: насколько точка тонет в дымке закрытых клеток. */
  readonly mist: Uint8Array;
  /** Сдвиг точки от ровной сетки: берег от него живой. */
  warp(x: number, y: number): readonly [dx: number, dy: number];
}

/** Размытие клетки (в клетках) и порог суши: одиночный остров ещё остаётся островом. */
const [SOFT, SHORE] = [0.45, 0.47];
/** Дальше стольких клеток от точки клетка на неё не влияет. */
const REACH = 1.5;
const STEPS = 128;

const erf = (x: number): number => {
  const t = 1 / (1 + 0.47047 * Math.abs(x));
  return Math.sign(x) * (1 - t * (0.3480242 + t * (-0.0958798 + t * 0.7478556)) * Math.exp(-x * x));
};
/** Доля размытой клетки в точке на расстоянии `i / STEPS` от её середины. */
const SHARE = Float32Array.from({ length: REACH * STEPS + 2 }, (_, i) => (erf((i / STEPS + 0.5) / SOFT / Math.SQRT2) - erf((i / STEPS - 0.5) / SOFT / Math.SQRT2)) / 2);

/** Расстояние до ближайшей точки другого цвета: два прохода по листу. Края листа — одного цвета, море. */
export function distance(paint: Int16Array, width: number, height: number): Float32Array {
  const far = new Float32Array(paint.length).fill(1e6);
  for (let i = 0; i < paint.length - width; i++) {
    if (paint[i + 1] !== paint[i]) far[i] = far[i + 1] = 0.5;
    if (paint[i + width] !== paint[i]) far[i] = far[i + width] = 0.5;
  }
  for (let i = width + 1; i < far.length; i++) {
    let d = far[i]!;
    if (d <= 1) continue;
    d = Math.min(d, far[i - 1]! + 1, far[i - width]! + 1, far[i - width - 1]! + Math.SQRT2, far[i - width + 1]! + Math.SQRT2);
    far[i] = d;
  }
  for (let i = far.length - width - 2; i >= 0; i--) {
    let d = far[i]!;
    if (d <= 1) continue;
    d = Math.min(d, far[i + 1]! + 1, far[i + width]! + 1, far[i + width + 1]! + Math.SQRT2, far[i + width - 1]! + Math.SQRT2);
    far[i] = d;
  }
  return far;
}

/** Волна вдоль оси: из произведений двух таких складывается плавный сдвиг точек. */
const wave = (length: number, step: number, from: number): Float32Array => Float32Array.from({ length }, (_, i) => 0.4 * Math.sin(i * step + from));

export function atlasLand(sheet: Sheet, width: number, height: number): AtlasLand {
  const { cols, rows, land, fog, provinces, left, top, side } = sheet;
  const owners = [...new Set(provinces.map((p) => p.owner))];
  const ownerOf = Int16Array.from(provinces, (p) => owners.indexOf(p.owner));
  const [quick, slow] = [1.9 / side, 0.8 / side];
  const [x1, y1, x2, y2] = [wave(width, quick, 1), wave(height, quick, 2), wave(width, slow, 3), wave(height, slow, 4)];
  // Сдвиг в клетках: быстрая волна и медленная, по осям крест-накрест.
  const warp = (x: number, y: number): readonly [number, number] => [(x1[x]! * y1[y]! + x2[x]! * y2[y]!) * side, (x2[x]! * y1[y]! - x1[x]! * y2[y]!) * side];

  // Клетка, вокруг которой всё одинаково, красится без счёта: так большая часть листа.
  const plain = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const own = r * cols + c;
    let same = 1;
    for (let dr = -2; dr <= 2 && same; dr++) for (let dc = -2; dc <= 2; dc++) {
      const inside = r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols;
      const at = inside ? own + dr * cols + dc : -1;
      if ((inside ? land[at] : -1) !== land[own] || (inside ? fog[at] : 0) !== fog[own]) { same = 0; break; }
    }
    plain[own] = same;
  }

  const own = new Int16Array(width * height).fill(-1);
  const parts = new Int16Array(width * height).fill(-1);
  const mist = new Uint8Array(width * height);
  const weight = new Float32Array(provinces.length);
  const met: number[] = [];
  for (let i = 0, y = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const u = (x - left) / side + x1[x]! * y1[y]! + x2[x]! * y2[y]!;
    const v = (y - top) / side + x2[x]! * y1[y]! - x1[x]! * y2[y]!;
    const row = Math.floor(v);
    const col = Math.floor(u - (row & 1) / 2);
    if (row >= 0 && row < rows && col >= 0 && col < cols && plain[row * cols + col]) {
      const cell = row * cols + col;
      if (land[cell]! >= 0) (parts[i] = land[cell]!), (own[i] = ownerOf[land[cell]!]!);
      if (fog[cell]) mist[i] = 255;
      continue;
    }
    if (row < -2 || row > rows + 1 || col < -2 || col > cols + 1) continue;
    let sum = 0;
    let dim = 0;
    for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
      const down = Math.abs(v - r - 0.5);
      if (down >= REACH) continue;
      const share = SHARE[(down * STEPS) | 0]!;
      const start = u - (r & 1) / 2;
      const mid = Math.floor(start);
      for (let c = Math.max(0, mid - 1); c <= Math.min(cols - 1, mid + 1); c++) {
        const cell = r * cols + c;
        const w = share * SHARE[(Math.abs(start - c - 0.5) * STEPS) | 0]!;
        if (fog[cell]) dim += w;
        const p = land[cell]!;
        if (p < 0) continue;
        if (!weight[p]) met.push(p);
        weight[p]! += w;
        sum += w;
      }
    }
    // Закрытый край берегом не считается: земля доходит до него и тает.
    if (sum + dim * 0.5 > SHORE && sum > 0.2) {
      let best = met[0]!;
      for (const p of met) if (weight[p]! > weight[best]!) best = p;
      parts[i] = best;
      own[i] = ownerOf[best]!;
    }
    mist[i] = Math.min(255, dim * 420);
    for (const p of met) weight[p] = 0;
    met.length = 0;
  }

  const seam = new Uint8Array(width * height);
  for (let i = 0; i < parts.length - width; i++) {
    const p = parts[i]!;
    if (p >= 0 && ((parts[i + 1]! >= 0 && parts[i + 1] !== p) || (parts[i + width]! >= 0 && parts[i + width] !== p))) seam[i] = 1;
  }
  return { width, height, side, owners, own, near: distance(own, width, height), seam, mist, warp };
}
