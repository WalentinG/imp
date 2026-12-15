// Действия с наборами товаров.

import type { Bundle, Good } from '../../content/index.ts';

export type Tally = Partial<Record<Good, number>>;

export const times = (bundle: Bundle, n: number): Bundle => Object.fromEntries(Object.entries(bundle).map(([good, k]) => [good, k * n]));

export function sum(bundles: readonly Bundle[]): Tally {
  const total: Tally = {};
  for (const bundle of bundles) for (const [good, n] of Object.entries(bundle)) total[good as Good] = (total[good as Good] ?? 0) + n;
  return total;
}
