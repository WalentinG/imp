// Карта частей 7в и 7г: шесть держав в ряд с сухими границами («Свод правил — армия и бой», раздел 11).
import { createGame, type Game, type Grid } from '../src/index.ts';
import { MINORS } from './bot.ts';
import { PORTUGAL } from './helpers.ts';
import { SIX, rowOf } from './six.ts';
import { landCopy, threeFrom } from './twelve.ts';

/** Перешеек между копиями: ряд 6, от столбца 9 копии до первого столбца следующей включительно. */
const ROW = 6;
const FROM = 9;
const first = (i: number): number => 3 * i + 1;

/** Малые страны прежних партий; Саксония продаёт ещё лошадь за ход: выгонов на карте нет, а конной артиллерии нужна лошадь. */
const SELLERS = MINORS.map((m) => ({ ...m, sells: { ...m.sells, horses: 1 } }));

/** Шесть копий portugal.json, у державы i области 3i + 1 (север), 3i + 2 (восток) и 3i + 3 (столица); для победы нужно 10 из 18. */
export function borderGrid(one: Grid = PORTUGAL): Grid {
  const row = rowOf(one, SIX.map((_, i) => landCopy(one, first(i))));
  const step = (row.w - one.w) / (SIX.length - 1);
  const pave = (line: string, fill: (i: number) => string): string =>
    [...line].map((old, x) => (x % step >= FROM || (x % step === 0 && x > 0) ? fill(Math.floor((x - 1) / step)) : old)).join('');
  const east = (i: number): string => (first(i) + 1).toString(36);
  return {
    ...row,
    // Справа от последней копии перешейка нет.
    cells: row.cells.map((line, y) => (y === ROW ? pave(line, (i) => (i < SIX.length - 1 ? 'g' : '?')) : line)),
    provinces: row.provinces!.map((line, y) => (y === ROW ? pave(line, (i) => (i < SIX.length - 1 ? east(i) : '0')) : line)),
  };
}

export const border = (seed = 1): Game =>
  createGame(borderGrid(), {
    powers: SIX,
    modules: { politics: { powers: Object.fromEntries(SIX.map((p, i) => [p, { provinces: threeFrom(first(i)) }])) }, trade: { minors: SELLERS } },
  }, seed);
