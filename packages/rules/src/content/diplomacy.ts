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
