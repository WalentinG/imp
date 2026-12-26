// Случай боя: одно число в состоянии, поэтому бой с тем же номером идёт так же.
import type { Battle } from './types.ts';

function mix(z: number): number {
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/** Целое в [0, n). */
export function roll(b: Pick<Battle, 'rng'>, n: number): number {
  b.rng = (b.rng + 0x9e3779b9) >>> 0;
  return Math.floor((mix(b.rng) / 0x1_0000_0000) * n);
}

/** Отдельный поток для рисунка поля: не трогает случай боя. */
export function stream(seed: number): (n: number) => number {
  const s = { rng: mix(seed ^ 0x51ed270b) };
  return (n) => roll(s, n);
}
