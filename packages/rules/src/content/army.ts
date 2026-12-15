// Полки. Источник: «Свод правил — армия и бой», раздел 2. Виды эпохи 1; цены [Н].

import type { Bundle } from './goods.ts';

/** Ш3: материалы за полк; к ним — один крестьянин. Порядок — как в таблице свода. */
export const REGIMENTS = Object.freeze({
  levies: { cloth: 1 },
  pikemen: { cloth: 1, castIron: 1 },
  arquebusiers: { cloth: 1, castIron: 1, bronze: 1 },
  bowmen: { cloth: 1, lumber: 1 },
  squires: { cloth: 1, horses: 1 },
  knights: { cloth: 1, castIron: 1, horses: 1 },
  culverin: { lumber: 1, bronze: 2 },
} as const satisfies Readonly<Record<string, Bundle>>);
export type RegimentKind = keyof typeof REGIMENTS;
export const isRegiment = (name: unknown): name is RegimentKind => typeof name === 'string' && Object.hasOwn(REGIMENTS, name);

/** Ш2: полки в столице малой страны в начале партии [Н]. */
export const GARRISON: readonly RegimentKind[] = ['pikemen', 'pikemen', 'arquebusiers', 'arquebusiers'];

/** Ш8: потери полка за ход без еды; на 100 полк погибает [Н]. */
export const HUNGER_LOSS = 25;
/** Ш9: сколько потерь восстанавливает за ход сытый полк [Н]. */
export const REST = 10;
