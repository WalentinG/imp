// Ь17–Ь19: сколько у страны клеток каждого вида.
import type { Random } from './random.ts';

/** Ь17: доли местности в процентах. Порядок — порядок раздачи остатка. */
export const SHARES = { g: 17, F: 17, '.': 12, M: 11, p: 10, h: 10, b: 10, w: 5, s: 5, r: 3 } as const;
export type Code = keyof typeof SHARES;
export const CODES = Object.keys(SHARES) as Code[];
export type Counts = Record<Code, number>;

/** Ь18: чего у державы много и чего мало. */
export const TILT: Readonly<Record<string, { readonly much: Code; readonly little: Code }>> = {
  england: { much: 'F', little: 'g' },
  spain: { much: 'M', little: 'F' },
  sweden: { much: 'b', little: 'g' },
  france: { much: 'g', little: 'w' },
  holland: { much: 'p', little: 'M' },
  portugal: { much: 'h', little: 'M' },
};
export const MUCH = [1.3, 1.5] as const;
export const LITTLE = [0.6, 0.8] as const;
/** Ь19. */
const SWAY = 0.15;

const between = (random: Random, [from, to]: readonly [number, number]): number => from + (to - from) * random();

/** Целые числа, пропорциональные `parts`; в сумме ровно `size`. */
export function apportion(parts: readonly number[], size: number): number[] {
  const whole = parts.reduce((a, b) => a + b);
  const exact = parts.map((part) => (part * size) / whole);
  const counts = exact.map(Math.floor);
  // Остаток — тем, кого округление обделило сильнее.
  const order = exact.map((n, i) => [n - counts[i]!, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const left = size - counts.reduce((a, b) => a + b);
  for (const [, i] of order.slice(0, left)) counts[i]!++;
  return counts;
}

/** Клетки каждого вида у страны в `size` клеток; в сумме ровно `size`. */
function countsOf(random: Random, name: string, size: number): Counts {
  const tilt = TILT[name];
  const parts = CODES.map((code) => {
    const lean = code === tilt?.much ? between(random, MUCH) : code === tilt?.little ? between(random, LITTLE) : 1;
    return SHARES[code] * lean * between(random, [1 - SWAY, 1 + SWAY]);
  });
  const counts = apportion(parts, size);
  return Object.fromEntries(CODES.map((code, i) => [code, counts[i]!])) as Counts;
}

/** Ь18 выполнено и после случайности Ь19 и округления: «много» выше средней доли по державам, «мало» ниже. */
export function tilted(all: ReadonlyMap<string, Counts>, sizes: ReadonlyMap<string, number>): boolean {
  const powers = [...all.keys()].filter((name) => TILT[name]);
  const share = (name: string, code: Code): number => all.get(name)![code] / sizes.get(name)!;
  const mean = (code: Code): number => powers.reduce((sum, name) => sum + share(name, code), 0) / powers.length;
  return powers.every((name) => share(name, TILT[name]!.much) > mean(TILT[name]!.much) && share(name, TILT[name]!.little) < mean(TILT[name]!.little));
}

/** Местность всех стран разом; не вышел уклон — бросок повторяется. */
export function drawCounts(random: Random, sizes: ReadonlyMap<string, number>): Map<string, Counts> {
  for (;;) {
    const all = new Map([...sizes].map(([name, size]) => [name, countsOf(random, name, size)]));
    if (tilted(all, sizes)) return all;
  }
}
