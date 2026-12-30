// Войска племён (Й15, Й41, Й52, Й53). Источник: «Свод правил — новый свет», раздел 4. Силы и числа [Н]: в мануале их нет.

import type { RegimentKind } from './army.ts';

export type TribalKind = 'clubmen' | 'spearmen' | 'archers' | 'horseWarriors';

/** Й41: кем становится полк племени у державы: до колонии он таких не знал. */
export const SETTLED: Readonly<Record<TribalKind, RegimentKind>> = Object.freeze({ clubmen: 'levies', spearmen: 'pikemen', archers: 'bowmen', horseWarriors: 'cossacks' });
export const isTribal = (kind: string): kind is TribalKind => Object.hasOwn(SETTLED, kind);

export interface TribeArmy {
  /** Пешие по порядку, по кругу: первые пять — обычная область. */
  readonly foot: readonly Exclude<TribalKind, 'horseWarriors'>[];
  /** Полков в обычной области, в твердыне (самой богатой) и в столице. */
  readonly sizes: readonly [province: number, stronghold: number, capital: number];
  /** Й53: какая доля полков, в процентах, в конце концов сядет на коней. */
  readonly riders: number;
}

const [C, S, A] = ['clubmen', 'spearmen', 'archers'] as const;
const army = (foot: TribeArmy['foot'], sizes: TribeArmy['sizes'], riders = 0): TribeArmy => ({ foot, sizes, riders });

export const TRIBE_ARMIES: Readonly<Record<string, TribeArmy>> = Object.freeze({
  aztec: army([S, C, S, C, S, A, C, S], [5, 12, 16]),
  inca: army([S, S, C, S, A, C, S], [5, 10, 14]),
  tupi: army([A, A, A, A, A, C], [5, 9, 12]),
  iroquois: army([C, C, C, A, C], [5, 9, 11]),
  maya: army([S, A], [5, 9, 11]),
  sioux: army([A, C, A], [5, 7, 9], 80),
  pueblo: army([A, A, C], [4, 7, 9], 50),
  cherokee: army([C, A], [4, 7, 9], 33),
  huron: army([A, C], [4, 7, 9]),
  chibcha: army([S, S, A], [3, 6, 8]),
});
/** Племя, которого нет в таблице. */
export const PLAIN_TRIBE: TribeArmy = army([S, A], [4, 7, 9]);

/** Й56: столько полков, но хотя бы на один меньше обычной области, стоит на окраине — самой бедной у моря [Н]. */
export const TRIBE_EDGE = 3;

/** Й52: на этих ходах в каждой области племени прибавляется полк. */
export const TRIBE_GROWTH: readonly number[] = [30, 60, 90];
/** Й53: на этих ходах на конях уже столько процентов будущих конных. */
export const TRIBE_HORSES: readonly (readonly [turn: number, percent: number])[] = [[60, 50], [90, 100]];
/** Й41: столько полков из столицы и из другой области переходят хозяину колонии. */
export const TRIBE_JOINS = Object.freeze({ capital: 4, province: 2 });
