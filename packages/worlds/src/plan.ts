// Ь8, Ь12, Ь42, Ь43: кто на карте, сколько у кого областей и земли, кто живёт на острове. Решается до суши.
import { LAND } from './land.ts';
import { MINORS } from './names.ts';
import { randomOf, shuffled } from './random.ts';

/** Ь4: 25 областей у держав и 26 у малых стран. */
export const PROVINCES = 51;

/** Ь43: области и клетки в области. */
export const SIZES = {
  england: [4, 14],
  france: [5, 13],
  holland: [4, 13],
  portugal: [4, 12],
  spain: [4, 15],
  sweden: [4, 14],
} as const satisfies Readonly<Record<string, readonly [number, number]>>;

/** Ь42: на этой доле карт остров с Англией делит одна малая страна — Альба. */
const SHARED = 1 / 3;

export interface Plan {
  readonly name: string;
  readonly power: boolean;
  readonly provinces: number;
  /** Сколько клеток земли. */
  readonly area: number;
  readonly island: boolean;
}

export const total = (plans: readonly Plan[]): number => plans.reduce((sum, { area }) => sum + area, 0);

/** Сперва державы, потом малые страны. */
export function makePlan(world: number): Plan[] {
  const random = randomOf(world, 'plan');
  const guest = random() < SHARED;
  const powers = Object.entries(SIZES).map(([name, [provinces, size]]): Plan => ({ name, power: true, provinces, area: provinces * size, island: name === 'england' }));
  // Ь12: у малой страны 4–5, вместе 26; земли — поровну на область.
  const counts = shuffled(random, [4, 4, 4, 4, 5, 5]);
  const size = (LAND - total(powers)) / counts.reduce((a, b) => a + b);
  return [...powers, ...Object.keys(MINORS).map((name, i): Plan => ({ name, power: false, provinces: counts[i]!, area: counts[i]! * size, island: guest && name === 'alba' }))];
}
