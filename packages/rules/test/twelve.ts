// Карта этапа 6: шесть держав и шесть малых стран («Свод правил — дипломатия», раздел 10).
import { createGame, type Game, type Grid } from '../src/index.ts';
import type { Minor } from '../src/modules/trade/minors.ts';
import { PORTUGAL } from './helpers.ts';
import { SIX, powerCopy, rowOf, type Copy } from './six.ts';

export const LANDS = ['alba', 'bern', 'corsica', 'denmark', 'flanders', 'genoa'] as const;

/** Три области копии с номера `first`: север с Порту, восток с Алексом, всё остальное с Лиссабоном. */
export const landCopy = (one: Grid, first: number): Copy => ({ province: (old) => first + (old === 2 ? 0 : old === 3 ? 1 : 2), towns: one.towns! });
export const threeFrom = (first: number): number[] => [first, first + 1, first + 2];
/** Номера областей страны i идут после шести держав. */
const north = (i: number): number => SIX.length + 1 + 3 * i;

/** Двенадцать копий portugal.json: области держав 1–6, стран — 7–24, для победы нужно 13. */
export const twelveGrid = (one: Grid = PORTUGAL): Grid =>
  rowOf(one, [...SIX.map((_, i) => powerCopy(one, i + 1)), ...LANDS.map((_, i) => landCopy(one, north(i)))]);

/** Покупки каждой страны; продаёт она то, что даёт её земля (В6). */
export const BUYERS: readonly Minor[] = LANDS.map((id) => ({ id, buys: { cloth: 1, lumber: 1, paper: 1, bronze: 1, castIron: 1 } }));

export const twelve = (seed = 1): Game =>
  createGame(
    twelveGrid(),
    {
      powers: SIX,
      modules: {
        politics: {
          powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: [i + 1] }])),
          minors: Object.fromEntries(LANDS.map((m, i) => [m, { provinces: threeFrom(north(i)) }])),
        },
        trade: { minors: BUYERS },
      },
    },
    seed,
  );
