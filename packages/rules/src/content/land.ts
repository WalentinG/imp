// Числа работ на земле. Источник: «Свод правил — земля и перевозки», разделы 2–4;
// цена отряда — «Свод правил — промышленность», раздел 6;
// рельсы и город — «Свод правил — железные дороги и города», разделы 1 и 2; форты — «Свод правил — армия и бой», раздел 3.
// [Н] — наше число, в мануале его нет; правится здесь одной строкой.

import type { Bundle, Ore } from './goods.ts';

export const UNIT_KINDS = ['builder', 'engineer', 'explorer', 'railBuilder'] as const;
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
/** Г20: сколько ходов инженер ведёт дорогу через трудную местность; через остальную — 1 [И]. */
const ROAD_TURNS: Readonly<Record<string, number>> = Object.freeze({ h: 2, b: 2, w: 2, M: 3 });
/** Г20: дорога между клетками с такими кодами. Срок — по более трудной из двух. */
export const roadWork = (from: string, to: string): WorkSpec => spec(1, 1, Math.max(ROAD_TURNS[from] ?? 1, ROAD_TURNS[to] ?? 1));
/** Ж4: участок рельсов поверх дороги. Сталь и доски [М], числа [Н]. */
export const RAIL_WORK: WorkSpec = Object.freeze({ cost: Object.freeze({ lumber: 1, steel: 1 }), turns: 1 });
/** Ж3: в горах рельсы не кладут до «динамита» (этап 7). */
export const NO_RAIL_TERRAIN: readonly string[] = ['M'];
/** Г21: порт. Цена и срок [Н]. */
export const PORT_WORK = spec(5, 5, 2);
/** Ж10: улучшение города. Цена и срок [Н]. */
export const TOWN_WORK = spec(8, 8, 3);
/** Г25: форт у каждого города на карте в начале партии [М]. */
export const START_FORT = 1;
/** Г26: подъём форта НА этот уровень. Цена [М], срок [Н]. */
export const FORT_WORK: Readonly<Record<number, WorkSpec>> = Object.freeze({
  1: Object.freeze({ cost: Object.freeze({ lumber: 3, bronze: 3 }), turns: 1 }),
  2: Object.freeze({ cost: Object.freeze({ lumber: 4, bronze: 4 }), turns: 2 }),
});
/** Г21: на холмах и в горах порт не ставится. */
export const NO_PORT_TERRAIN: readonly string[] = ['h', 'b', 'M'];

/** К8: уровень клеток вокруг столицы в начале партии [Н]. */
export const CAPITAL_RING_LEVEL = 1;

/** К5, К6: шанс месторождения на клетке и веса видов руды [Н]. Ключ — код клетки. */
export const DEPOSITS: Readonly<Record<string, { readonly chance: number; readonly kinds: readonly (readonly [Ore, number])[] }>> = Object.freeze({
  b: { chance: 0.5, kinds: [['iron', 3], ['coal', 3], ['copper', 2]] },
  M: { chance: 0.5, kinds: [['iron', 3], ['coal', 3], ['copper', 2]] },
  w: { chance: 0.5, kinds: [['tin', 1]] },
});

/** П5, П7, П11, Ж6: уровни перевозки (дорога — без наук) и стартовые трюмы. */
export const CARRY = Object.freeze({ road: 1, rail: 4, port: 4, capital: 4 });
export const START_HOLDS = 6;
