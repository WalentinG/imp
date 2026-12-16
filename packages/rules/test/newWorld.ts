// Карта баланса Нового Света («Свод правил — новый свет», раздел 11, часть 9д): внизу шесть держав по одной области и шесть малых стран по три,
// над ними четыре ряда моря и пять одинаковых племён по две области. Старый Свет — 24 области, для победы нужно 13.
import { createGame, type Game, type Grid, type PowerId } from '../src/index.ts';
import { SIX } from './six.ts';
import { BUYERS, LANDS, threeFrom, twelveGrid } from './twelve.ts';

export const TRIBES = ['aztec', 'inca', 'maya', 'sioux', 'tupi'] as const;

/** Земля племени: запад со столицей и восток, оба города у воды. Пряности — у города, остальное — по дороге. */
const ISLE = ['cMdu', 'ibnt', 'uMtn', 'i.bc', 'dc.i'].map((west, y) => west + ['tMbc', 'nbdi', 'cMnu', 'cb.t', 'i.cd'][y]!);
const SIDE = ISLE[0]!.length;
/** Рядов над островами и между светами: вместе с островами — чётное число, иначе соседи клеток сдвинутся. */
const TOP = 1;
const OCEAN = 4;
const DY = TOP + ISLE.length + OCEAN;
/** Области Нового Света идут за Старым: 25–34. */
const FIRST = 25;
const landsOf = (i: number): number[] => [FIRST + 2 * i, FIRST + 2 * i + 1];

export function newWorldGrid(): Grid {
  const old = twelveGrid();
  const step = old.w / TRIBES.length;
  const xOf = (i: number): number => 2 * Math.round((step * (i + 0.5) - SIDE / 2) / 2); // чётный сдвиг: соседи у всех племён одинаковые
  const strip = (blank: string, island: (i: number, y: number) => string): string[] =>
    Array.from({ length: DY }, (_, row) => {
      const line = [...blank.repeat(old.w)];
      const y = row - TOP;
      if (y >= 0 && y < ISLE.length) TRIBES.forEach((_, i) => line.splice(xOf(i), SIDE, ...island(i, y)));
      return line.join('');
    });
  const sign = (n: number): string => n.toString(36);
  return {
    ...old,
    h: old.h + DY,
    cells: [...strip('~', (_, y) => ISLE[y]!), ...old.cells],
    provinces: [...strip('0', (i) => landsOf(i).map((p) => sign(p).repeat(SIDE / 2)).join('')), ...old.provinces!],
    towns: [
      ...TRIBES.flatMap((name, i) => [
        { x: xOf(i) + 2, y: TOP + 4, type: 'capital' as const, name, province: landsOf(i)[0]! },
        { x: xOf(i) + 5, y: TOP + 4, type: 'town' as const, name: `${name} 2`, province: landsOf(i)[1]! },
      ]),
      ...old.towns!.map((t) => ({ ...t, y: t.y + DY })),
    ],
    rivers: old.rivers!.map((path) => path.map(([x, y]) => [x!, y! + DY] as const)),
  };
}

/** Сетка одна на все партии: карта от номера партии не зависит. */
const grid = newWorldGrid();

/** `seats[i]` — какая держава на месте i, с запада на восток. */
export const newWorld = (seed = 1, seats: readonly PowerId[] = SIX): Game =>
  createGame(
    grid,
    {
      powers: SIX,
      modules: {
        politics: {
          powers: Object.fromEntries(seats.map((p, i) => [p, { provinces: [i + 1] }])),
          minors: Object.fromEntries(LANDS.map((m, i) => [m, { provinces: threeFrom(SIX.length + 1 + 3 * i) }])),
          tribes: Object.fromEntries(TRIBES.map((t, i) => [t, { provinces: landsOf(i) }])),
        },
        trade: { minors: [...BUYERS, ...TRIBES.map((id) => ({ id, buys: BUYERS[0]!.buys! }))] },
      },
    },
    seed,
  );
