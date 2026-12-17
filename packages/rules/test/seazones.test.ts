// Морские зоны: правила Щ15–Щ17 свода «Флот». Часть 8б, пункт 1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBoard, coastTouches, portZone, seaZones, zoneCell, zoneSteps, type Grid } from '../src/board/index.ts';
import { sea } from './sea.ts';

/** Один ряд клеток: `g` — суша, `~` — море; номера областей — вторая строка. */
const strip = (cells: string, provinces: string, rivers: [number, number][][] = []): ReturnType<typeof buildBoard> =>
  buildBoard({ version: 1, layout: 'staggered', w: cells.length, h: 1, seed: 1, cells: [cells], provinces: [provinces], rivers } as Grid);

test('Щ15: клетка моря относится к ближайшей области, при равенстве — к клетке суши с меньшим номером', () => {
  const board = strip('g~~~g', '10002');
  const { zoneOf, cells } = seaZones(board);
  assert.deepEqual(cells, [[1, 2], [3]]); // клетка 2 равно далека от обеих, её берёт суша с номером 0 — область 1
  assert.equal(zoneOf.get(2), 1);
  assert.equal(zoneOf.get(3), 2);
  assert.equal(zoneOf.has(0), false); // суша в зонах не стоит
  // Номер клетки суши решает, а не номер области: область 2 стоит слева.
  assert.deepEqual(seaZones(strip('g~~~g', '20001')).cells, [[1, 2], [3]]);
});

test('Щ15: связные клетки одной области — одна зона, несвязные — две; суша без области моря не делит', () => {
  assert.deepEqual(seaZones(strip('g~g~g', '11111')).cells, [[1], [3]]);
  assert.deepEqual(seaZones(strip('g~~g', '1001')).cells, [[1, 2]]);
  assert.deepEqual(seaZones(strip('ggg~', '0100')).cells, [[3]]); // клетка суши 2 без области: берётся ближайшая с областью, клетка 1
  assert.deepEqual(seaZones(strip('gggg', '1111')).cells, []);
  assert.deepEqual(seaZones(strip('~~~~', '0000')).cells, []); // суши нет — зон нет
  assert.equal(zoneCell(strip('g~~~g', '10002'), 2), 3);
});

test('Щ15: море дальше семи клеток от суши — открытое, оно делится на полосы 3 × 11', () => {
  const ocean = strip(`g${'~'.repeat(20)}g`, `1${'0'.repeat(20)}2`);
  assert.deepEqual(seaZones(ocean).cells, [[1, 2, 3, 4, 5, 6, 7], [8], [9, 10, 11], [12, 13], [14, 15, 16, 17, 18, 19, 20]]);
  assert.equal(zoneSteps(ocean, 1, 5), 4);
  assert.equal(seaZones(strip(`g${'~'.repeat(14)}g`, `1${'0'.repeat(14)}2`)).cells.length, 2); // открытого моря здесь нет
  // По высоте полоса — 11 рядов.
  const tall = buildBoard({ version: 1, layout: 'staggered', w: 1, h: 24, seed: 1, cells: ['g', ...Array<string>(23).fill('~')], provinces: ['1', ...Array<string>(23).fill('0')] } as Grid);
  assert.deepEqual(seaZones(tall).cells.map((c) => [c[0], c.length]), [[1, 7], [8, 3], [11, 11], [22, 2]]);
});

test('Щ15: зоны нумеруются по наименьшему номеру клетки и считаются один раз на карту', () => {
  const board = strip('~g~g~', '01010');
  assert.deepEqual(seaZones(board).cells, [[0], [2], [4]]);
  assert.equal(seaZones(board), seaZones(board));
});

test('Щ16: зоны соседние, если у них есть соседние клетки', () => {
  const { near } = seaZones(strip('g~~~g', '10002'));
  assert.deepEqual(near, [[2], [1]]);
  assert.deepEqual(seaZones(strip('g~g~g', '11111')).near, [[], []]); // между ними суша
  assert.equal(zoneSteps(strip('g~~~g', '10002'), 1, 2), 1);
  assert.equal(zoneSteps(strip('g~~~g', '10002'), 2, 2), 0);
  assert.equal(zoneSteps(strip('g~g~g', '11111'), 1, 2), null);
});

test('Щ16: на карте по кругу зоны соседние и через край, и связная зона через него не рвётся', () => {
  const round = (cells: string, provinces: string): ReturnType<typeof buildBoard> =>
    buildBoard({ version: 1, layout: 'staggered', w: cells.length, h: 1, seed: 1, cells: [cells], provinces: [provinces], edgeX: 'wrap' } as Grid);
  // Море области 1 лежит по обе стороны края: на плоской карте это две зоны, по кругу — одна.
  assert.deepEqual(seaZones(strip('~g~', '010')).cells, [[0], [2]]);
  assert.deepEqual(seaZones(round('~g~', '010')).cells, [[0, 2]]);
  // Из зоны 1 в зону 3 по плоской карте суша не пускает, по кругу — один шаг.
  assert.equal(zoneSteps(strip('~gg~gg~', '0110220'), 1, 3), null);
  const board = round('~~gg~gg~', '00110220');
  assert.deepEqual(seaZones(board).cells, [[0, 1], [4], [7]]);
  assert.equal(zoneSteps(board, 1, 3), 1);
  assert.equal(zoneSteps(board, 1, 2), null);
});

test('Щ17: порт выходит в зону ближайшей клетки моря; при равенстве — клетки с меньшим номером', () => {
  const bay = strip('~g~', '010');
  assert.deepEqual(seaZones(bay).cells, [[0], [2]]);
  assert.equal(portZone(bay, 1), 1);
  const board = strip('g~~~g', '10002');
  assert.equal(portZone(board, 0), 1);
  assert.equal(portZone(board, 4), 2);
  assert.equal(portZone(strip('gggg', '1111'), 1), null); // моря нет
});

test('Щ17: речной порт тоже выходит в зону ближайшей клетки моря', () => {
  const inland = (at: number): number | null => portZone(strip('~gggg~', '011110', [[[at, 0]]]), at);
  assert.equal(inland(2), 1); // до клетки 0 два шага, до клетки 5 три
  assert.equal(inland(3), 2);
  assert.equal(inland(1), 1);
});

test('берег области касается зоны, если клетка суши области соседствует с клеткой зоны', () => {
  const board = strip('g~~~g', '10002');
  assert.deepEqual([coastTouches(board, 1, 1), coastTouches(board, 1, 2), coastTouches(board, 2, 1), coastTouches(board, 2, 2)], [true, false, false, true]);
});

test('карта с общим морем: зоны соседних столиц соседние, самых дальних разделяют 5 шагов', () => {
  const game = sea();
  const ports = game.board.towns.map((t) => portZone(game.board, t.cell)!);
  assert.deepEqual(ports, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(ports.slice(1).map((zone, i) => seaZones(game.board).near[zone - 1]!.includes(ports[i]!)), [true, true, true, true, true]);
  assert.equal(zoneSteps(game.board, ports[0]!, ports[5]!), 5);
  assert.equal(zoneSteps(game.board, ports[0]!, ports[2]!), 2);
});
