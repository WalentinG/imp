// Случайность генератора: целочисленный хеш от пары чисел и номера мира. Math.random не используется нигде,
// поэтому один и тот же номер всегда даёт один и тот же мир.

export interface Noise {
  /** Хеш пары целых: число от 0 до 1, одно и то же для одного номера мира. */
  h2(x: number, y: number): number;
  /** Плавный шум в две октавы, от 0 до 1. */
  fbm2(x: number, y: number): number;
}

export function makeNoise(seed: number): Noise {
  const S = seed | 0;
  const h2 = (x: number, y: number): number => {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(S, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const vn = (x: number, y: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm2 = (x: number, y: number): number => vn(x, y) * 0.6 + vn(x * 2.1 + 11, y * 2.1 + 7) * 0.4;
  return { h2, fbm2 };
}

/** Плавная ступень: 0 до a, 1 после b. Работает и при a > b (тогда убывает). */
export function ss(a: number, b: number, t: number): number {
  t = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
