// Карта с общим морем (свод «Флот», раздел 11): шесть копий Португалии в ряд, как в `six.ts`, и четыре ряда моря сверху.
// Число рядов чётное, иначе собьётся сдвиг кирпичей. Зоны соседних столиц соседние, самых дальних разделяют 5 шагов.
import type { Grid } from '../src/board/index.ts';
import { createGame, type Game } from '../src/index.ts';
import { PORTUGAL } from './helpers.ts';
import { SIX, sixGrid } from './six.ts';

/** Столько рядов моря добавлено сверху. */
export const SKY = 4;

/** Ряд копий с общим морем над ним. */
export function withSea(row: Grid): Grid {
  const top = (fill: string): string[] => Array.from({ length: SKY }, () => fill.repeat(row.w));
  return {
    ...row,
    h: row.h + SKY,
    cells: [...top('~'), ...row.cells],
    provinces: [...top('0'), ...row.provinces!],
    towns: row.towns!.map((t) => ({ ...t, y: t.y + SKY })),
    rivers: row.rivers!.map((path) => path.map(([x, y]) => [x, y + SKY] as const)),
  };
}

export const seaGrid = (one: Grid = PORTUGAL): Grid => withSea(sixGrid(one));

/** Шесть держав (державе i — копия i) на карте с общим морем; воевать им нужно приказом `war`. */
export const sea = (modules: Record<string, unknown> = {}, seed = 1): Game =>
  createGame(seaGrid(), { powers: SIX, modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: [i + 1] }])) }, ...modules } }, seed);
