// Карта частей 7в и 7г: шесть держав в ряд с сухими границами («Свод правил — армия и бой», раздел 11).
import { createGame, type Game, type Grid } from '../src/index.ts';
import { MINORS } from './bot.ts';
import { PORTUGAL } from './helpers.ts';
import { GAP, SIX, rowOf } from './six.ts';
import { landCopy, threeFrom } from './twelve.ts';

/** Перешеек между копиями: ряд 6, от столбца 9 копии до первого столбца следующей включительно. */
const ROW = 6;
const FROM = 9;
const first = (i: number): number => 3 * i + 1;

/** Малые страны прежних партий; Саксония продаёт ещё лошадь и две бронзы за ход (и бронзу не покупает): выгонов на карте нет, а без пушек стену не взять (Ч9). */
export const SELLERS = MINORS.map(({ buys: { bronze: _, ...buys } = {}, ...m }) => ({ ...m, buys, sells: { ...m.sells, horses: 1, bronze: 2 } }));

/** Сухой перешеек от каждой копии ряда к следующей; `east(i)` — область копии i, которой он достаётся. */
export function isthmuses(row: Grid, one: Grid, east: (i: number) => number): Grid {
  const copies = (row.w + GAP) / (one.w + GAP);
  const step = one.w + GAP;
  const pave = (line: string, fill: (i: number) => string): string =>
    [...line].map((old, x) => (x % step >= FROM || (x % step === 0 && x > 0) ? fill(Math.floor((x - 1) / step)) : old)).join('');
  return {
    ...row,
    // Справа от последней копии перешейка нет.
    cells: row.cells.map((line, y) => (y === ROW ? pave(line, (i) => (i < copies - 1 ? 'g' : '?')) : line)),
    provinces: row.provinces!.map((line, y) => (y === ROW ? pave(line, (i) => (i < copies - 1 ? east(i).toString(36) : '0')) : line)),
  };
}

/** Шесть копий portugal.json, у державы i области 3i + 1 (север), 3i + 2 (восток) и 3i + 3 (столица); для победы нужно 10 из 18. */
export const borderGrid = (one: Grid = PORTUGAL): Grid => isthmuses(rowOf(one, SIX.map((_, i) => landCopy(one, first(i)))), one, (i) => first(i) + 1);

export const border = (seed = 1): Game =>
  createGame(borderGrid(), {
    powers: SIX,
    modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: threeFrom(first(i)) }])) }, trade: { minors: SELLERS } },
  }, seed);
