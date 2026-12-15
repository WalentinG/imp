// Числа работ на земле. Источник: «Свод правил — земля и перевозки», разделы 2–4;
// цена отряда — «Свод правил — промышленность», раздел 6.
// [Н] — наше число, в мануале его нет; правится здесь одной строкой.

import type { Bundle, Ore } from './goods.ts';

export const UNIT_KINDS = ['builder', 'engineer', 'explorer'] as const;
export type UnitKind = (typeof UNIT_KINDS)[number];

/** Г1: отряды державы в начале партии. Первый встаёт в столицу, остальные — на соседние клетки. */
export const START_UNITS: readonly UnitKind[] = ['engineer', 'builder', 'explorer'];

/** О1: цена отряда, одна на все виды [И]. */
export const UNIT_COST: Bundle = Object.freeze({ money: 500, paper: 3 });

export interface WorkSpec {
  readonly cost: Bundle;
  /** Срок в ходах, считая ход приказа. */
  readonly turns: number;
}

const spec = (lumber: number, castIron: number, turns: number): WorkSpec => Object.freeze({ cost: Object.freeze({ lumber, castIron }), turns });

/** Г11, Г13: подъём клетки НА этот уровень. Цена [М], срок [Н]. */
export const LEVEL_WORK: Readonly<Record<number, WorkSpec>> = Object.freeze({
  1: spec(1, 1, 1),
  2: spec(4, 4, 2),
  3: spec(8, 8, 3),
  4: spec(16, 16, 4),
});
/** Г20: дорога в соседнюю клетку. */
export const ROAD_WORK = spec(1, 1, 1);
/** Г21: порт. Цена и срок [Н]. */
export const PORT_WORK = spec(5, 5, 2);
/** Г21: на холмах и в горах порт не ставится. */
export const NO_PORT_TERRAIN: readonly string[] = ['h', 'b', 'M'];

/** К8: уровень клеток вокруг столицы в начале партии [Н]. */
export const CAPITAL_RING_LEVEL = 1;
/** Г12: предел уровня до этапа науки, если настройка партии не говорит иначе [Н]. */
export const DEFAULT_MAX_LEVEL = 4;

/** К5, К6: шанс месторождения на клетке и веса видов руды [Н]. Ключ — код клетки. */
export const DEPOSITS: Readonly<Record<string, { readonly chance: number; readonly kinds: readonly (readonly [Ore, number])[] }>> = Object.freeze({
  b: { chance: 0.5, kinds: [['iron', 3], ['coal', 3], ['copper', 2]] },
  M: { chance: 0.5, kinds: [['iron', 3], ['coal', 3], ['copper', 2]] },
  w: { chance: 0.5, kinds: [['tin', 1]] },
});

/** П5, П7, П11: уровни перевозки и стартовые трюмы. */
export const CARRY = Object.freeze({ road: 1, port: 4, capital: 4 });
export const START_HOLDS = 6;
