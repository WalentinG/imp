// Партия этапа 4б: шесть одинаковых держав на одной карте («Свод правил — торговля», раздел 13).
import type { GridTown } from '../src/board/index.ts';
import { createGame, type Game, type Grid } from '../src/index.ts';
import { PORTUGAL } from './helpers.ts';

export const SIX = ['england', 'france', 'holland', 'portugal', 'spain', 'sweden'] as const;

/** Столбцы моря между копиями. */
export const GAP = 2;

/** Копия сетки в ряду: новый номер её прежней области и какие города оставить. */
export interface Copy {
  readonly province: (old: number) => number;
  readonly towns: readonly GridTown[];
}

/** Копии одной сетки в ряд, между ними море. Номера областей — по основанию 36. */
export function rowOf(one: Grid, copies: readonly Copy[]): Grid {
  const gap = '0'.repeat(GAP);
  const dx = (i: number): number => i * (one.w + GAP);
  return {
    version: 1,
    layout: 'staggered',
    w: dx(copies.length) - GAP,
    h: one.h,
    seed: one.seed,
    cells: one.cells.map((row) => copies.map(() => row).join('~'.repeat(GAP))),
    provinces: one.provinces!.map((row) => copies.map(({ province }) => row.replace(/[1-9]/g, (old) => province(Number(old)).toString(36))).join(gap)),
    towns: copies.flatMap(({ province, towns }, i) => towns.map((t) => ({ ...t, x: t.x + dx(i), name: `${t.name} ${province(t.province!)}`, province: province(t.province!) }))),
    rivers: copies.flatMap((_, i) => one.rivers!.map((path) => path.map(([x, y]) => [x + dx(i), y] as const))),
    levels: {},
  };
}

/** Копия державы — одна область, из городов только столица. */
export const powerCopy = (one: Grid, province: number): Copy => ({ province: () => province, towns: one.towns!.filter((t) => t.type === 'capital') });

/** portugal.json, повторённая по горизонтали: копия i — область i + 1. */
export const sixGrid = (one: Grid = PORTUGAL): Grid => rowOf(one, SIX.map((_, i) => powerCopy(one, i + 1)));

/** Держава i владеет копией i; столицу politics находит сам. */
export const six = (modules: Record<string, unknown> = {}, seed = 1): Game =>
  createGame(sixGrid(), { powers: SIX, modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: [i + 1] }])) }, ...modules } }, seed);
