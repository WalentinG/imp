// Полки и бой. Источник: «Свод правил — армия и бой», разделы 2, 3 и 5. Виды эпохи 1.

import type { Bundle } from './goods.ts';

/** Ч13: строй рода войск от первых к последним; пушки форта стоят перед всеми [Н]. Роды эпохи 1. */
export const LINE = ['lightInfantry', 'lineInfantry', 'heavyInfantry', 'archers', 'lanceCavalry', 'lightCavalry', 'heavyArtillery'] as const;
export type Arm = (typeof LINE)[number];

export interface RegimentSpec {
  readonly arm: Arm;
  readonly fire: number;
  readonly melee: number;
  readonly range: number;
  readonly armor: number;
  /** «Ход»: из него складывается инициатива (Ч5). */
  readonly speed: number;
  /** Ш3: материалы за полк; к ним — один крестьянин. */
  readonly cost: Bundle;
}

/** Таблица полков раздела 2: свойства [М], цены [Н]. */
export const REGIMENTS = Object.freeze({
  levies: { arm: 'lightInfantry', fire: 0, melee: 3, range: 1, armor: 3, speed: 3, cost: { cloth: 1 } },
  pikemen: { arm: 'lineInfantry', fire: 0, melee: 5, range: 1, armor: 5, speed: 3, cost: { cloth: 1, castIron: 1 } },
  arquebusiers: { arm: 'heavyInfantry', fire: 5, melee: 1, range: 3, armor: 3, speed: 2, cost: { cloth: 1, castIron: 1, bronze: 1 } },
  bowmen: { arm: 'archers', fire: 3, melee: 1, range: 4, armor: 2, speed: 3, cost: { cloth: 1, lumber: 1 } },
  squires: { arm: 'lightCavalry', fire: 0, melee: 4, range: 1, armor: 4, speed: 6, cost: { cloth: 1, horses: 1 } },
  knights: { arm: 'lanceCavalry', fire: 0, melee: 6, range: 1, armor: 6, speed: 4, cost: { cloth: 1, castIron: 1, horses: 1 } },
  culverin: { arm: 'heavyArtillery', fire: 8, melee: 1, range: 5, armor: 2, speed: 2, cost: { lumber: 1, bronze: 2 } },
} as const satisfies Readonly<Record<string, RegimentSpec>>);
export type RegimentKind = keyof typeof REGIMENTS;
export const isRegiment = (name: unknown): name is RegimentKind => typeof name === 'string' && Object.hasOwn(REGIMENTS, name);

/** Ш2: полки в столице малой страны в начале партии [Н]. */
export const GARRISON: readonly RegimentKind[] = ['pikemen', 'pikemen', 'arquebusiers', 'arquebusiers'];

/** Ш8: потери полка за ход без еды; на 100 полк погибает [Н]. */
export const HUNGER_LOSS = 25;
/** Ш9: сколько потерь восстанавливает за ход сытый полк [Н]. */
export const REST = 10;

/** Потери, с которых сила полка 0 и он разбит (раздел 2). */
export const BROKEN = 50;
/** Э13: сколько процентов казны павшей державы забирает захватчик столицы [Н]; подбирается на балансе. */
export const PLUNDER = 50;
/** Г28: королевская пушка форта [М]. */
export const GUN = Object.freeze({ fire: 9, range: 9, armor: 2 });
/** Ч7: дистанции раундов под стенами и в поле [Н]. */
export const SIEGE_ROUNDS: readonly number[] = [13, 11, 9, 7, 5, 3, 1, 1, 1, 1];
export const FIELD_ROUNDS: readonly number[] = [6, 3, 1, 1, 1, 1, 1, 1];
/** Ч12: на сколько процентов меньше потери за целой стеной, по уровню форта [Н]. */
export const COVER: Readonly<Record<number, number>> = Object.freeze({ 1: 20, 2: 30, 3: 40 });
