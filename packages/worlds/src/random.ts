// Ь35: случайность только от номера мира. У каждого шага свой поток: лишний бросок в одном не сдвигает другой.

const mix = (z: number): number => {
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
};

/** Число в [0, 1), следующее в потоке. */
export type Random = () => number;

/** Поток шага `name` для мира `world`. */
export function randomOf(world: number, name: string): Random {
  let state = mix(world >>> 0) ^ mix(Math.floor(world / 0x1_0000_0000) ^ 0x9e3779b9);
  for (const char of name) state = mix(state ^ char.codePointAt(0)!);
  return () => {
    state = (state + 0x9e3779b9) >>> 0;
    return mix(state) / 0x1_0000_0000;
  };
}

export const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

export function shuffled<T>(random: Random, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
