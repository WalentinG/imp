// Случайность только от номера партии. У каждого модуля свой поток:
// лишний бросок в одном модуле не сдвигает другой.
// Состояние потока — одно число uint32, хранится в состоянии партии.

export type RngState = number;

/** Начальное состояние потока `name` для партии `seed` (FNV-1a + перемешивание). */
export function streamSeed(seed: number, name: string): RngState {
  let h = (0x811c9dc5 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return mix(h);
}

function mix(z: number): number {
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/** Поток случайных чисел (splitmix32). Меняется только внутри одного вызова фазы. */
export class Rng {
  state: RngState;

  constructor(state: RngState) {
    this.state = state >>> 0;
  }

  /** Целое uint32. */
  next(): number {
    this.state = (this.state + 0x9e3779b9) >>> 0;
    return mix(this.state);
  }

  /** Число в [0, 1). */
  float(): number {
    return this.next() / 0x1_0000_0000;
  }

  /** Целое в [0, n). */
  int(n: number): number {
    if (!Number.isInteger(n) || n <= 0) throw new RangeError(`Rng.int: ${n}`);
    return Math.floor(this.float() * n);
  }

  pick<T>(items: readonly T[]): T {
    const item = items[this.int(items.length)];
    if (item === undefined) throw new RangeError('Rng.pick: пустой список');
    return item;
  }
}
