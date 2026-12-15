// Партия этапа 4б: шесть одинаковых держав на одной карте («Свод правил — торговля», раздел 13).
import { createGame, type Game, type Grid } from '../src/index.ts';
import { PORTUGAL } from './helpers.ts';

export const SIX = ['england', 'france', 'holland', 'portugal', 'spain', 'sweden'] as const;

/** Столбцы моря между копиями. */
const GAP = 2;

/** portugal.json, повторённая по горизонтали: копия — одна область с номером 1–6, из городов только столица. */
export function sixGrid(one: Grid = PORTUGAL): Grid {
  const copies = SIX.map((_, i) => ({ province: i + 1, dx: i * (one.w + GAP) }));
  const capital = one.towns!.find((t) => t.type === 'capital')!;
  return {
    version: 1,
    layout: 'staggered',
    w: SIX.length * (one.w + GAP) - GAP,
    h: one.h,
    seed: one.seed,
    cells: one.cells.map((row) => copies.map(() => row).join('~'.repeat(GAP))),
    provinces: one.provinces!.map((row) => copies.map(({ province }) => row.replace(/[1-9]/g, String(province))).join('0'.repeat(GAP))),
    towns: copies.map(({ province, dx }) => ({ ...capital, x: capital.x + dx, name: `${capital.name} ${province}`, province })),
    rivers: copies.flatMap(({ dx }) => one.rivers!.map((path) => path.map(([x, y]) => [x + dx, y] as const))),
    levels: {},
  };
}

/** Держава i владеет копией i; столицу politics находит сам. */
export const six = (modules: Record<string, unknown> = {}, seed = 1): Game =>
  createGame(sixGrid(), { powers: SIX, modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: [i + 1] }])) }, ...modules } }, seed);
