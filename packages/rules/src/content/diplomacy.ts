// Числа дипломатии. Источник: «Свод правил — дипломатия», разделы 3–5.

import type { Bundle } from './goods.ts';

/** Представительства от низшего к высшему; их имена — это и имена приказов. */
export const MISSIONS = ['consulate', 'embassy'] as const;
export type Mission = (typeof MISSIONS)[number];

/** А1: цена представительства [М]. */
export const MISSION_COST: Readonly<Record<Mission, Bundle>> = Object.freeze({
  consulate: Object.freeze({ money: 500 }),
  embassy: Object.freeze({ money: 1000 }),
});

/** А7: сколько отношений даёт одна сделка за ход [Н]. */
export const DEAL_RELATION = 1;
/** А8: подарок за ход в долларах → сколько отношений он даёт [Н]. */
export const GIFTS: ReadonlyMap<number, number> = new Map([[100, 1], [300, 2], [1000, 4], [3000, 7]]);

/** А10: отношения, с которых страну можно звать в империю [Н]. */
export const JOIN_RELATION = 100;
/** А16: на сколько падают отношения с остальными странами за каждую присоединённую или захваченную область (А16, Э10) [Н]. */
export const PROVINCE_PENALTY = 5;
