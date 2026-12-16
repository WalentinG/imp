// Карта части 8г: шесть островов в ряд и общее море над ними («Свод правил — флот», раздел 11). У державы i области 3i + 1 (север),
// 3i + 2 (восток) и 3i + 3 (столица), как на карте воинов, но перешейков нет: до соседа только морем. Для победы нужно 10 из 18.
import { createGame, type Game, type Grid } from '../src/index.ts';
import { SELLERS } from './border.ts';
import { PORTUGAL } from './helpers.ts';
import { withSea } from './sea.ts';
import { SIX, rowOf } from './six.ts';
import { landCopy, threeFrom } from './twelve.ts';

const first = (i: number): number => 3 * i + 1;

export const islandsGrid = (one: Grid = PORTUGAL): Grid => withSea(rowOf(one, SIX.map((_, i) => landCopy(one, first(i)))));

export const islands = (seed = 1): Game =>
  createGame(islandsGrid(), {
    powers: SIX,
    modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: threeFrom(first(i)) }])) }, trade: { minors: SELLERS } },
  }, seed);
