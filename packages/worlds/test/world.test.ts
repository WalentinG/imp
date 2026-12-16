// Ь1–Ь6: что на входе и на выходе. Все сто миров — одна и та же выборка test/maps.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { makeCountries } from '../src/countries.ts';
import { Refusal, makeWorld } from '../src/index.ts';
import { politicsOf, refusals, worlds } from './maps.ts';

/** checkGrid из atlas: его файл — кусок страницы, а не модуль, поэтому читается текстом. */
const checkGrid = new Function(`${readFileSync(new URL('../../atlas/src/grid.js', import.meta.url), 'utf8')};return checkGrid`)() as (grid: unknown) => void;

test('Ь1: тот же номер даёт тот же мир до знака, другой — другой; номер — целое число', () => {
  for (const { seed, grid, options } of worlds.slice(0, 10)) assert.equal(JSON.stringify(makeWorld(seed)), JSON.stringify({ grid, options, seed }));
  assert.equal(new Set(worlds.map(({ grid }) => grid.provinces!.join())).size, worlds.length);
  assert.throws(() => makeWorld(1.5), /целое число/);
});

test('Ь2: сто номеров подряд дают карту или понятный отказ; карту принимают createGame и checkGrid', () => {
  assert.equal(worlds.length + refusals.length, 100);
  assert.ok(worlds.length >= 90, `карт ${worlds.length}`);
  for (const text of refusals) assert.match(text, /^Мир \d+: [a-z]+: .*[а-я]/);
  // createGame уже принял каждую карту в maps.ts.
  for (const world of worlds) checkGrid(world.grid);
});

test('Ь2: если страны не помещаются, отказ называет страну и причину', () => {
  const strip = new Set(Array.from({ length: 30 }, (_, i) => 10 * 46 + 5 + i));
  assert.throws(() => makeCountries(1, strip), (error) => error instanceof Refusal && /^[a-z]+: /.test(error.message));
});

test('Ь3: в сетке только земля, игровых слоёв нет', () => {
  for (const { grid } of worlds) assert.deepEqual(Object.keys(grid).sort(), ['cells', 'h', 'layout', 'provinces', 'rivers', 'seed', 'towns', 'version', 'w']);
});

test('Ь4: областей 51, номера 1–51; в каждой ровно один город', () => {
  const numbers = Array.from({ length: 51 }, (_, i) => i + 1);
  for (const { board, land } of worlds) {
    assert.deepEqual([...board.provinces.keys()], numbers);
    assert.deepEqual(board.towns.map((t) => t.province).sort((a, b) => a - b), numbers);
    for (const town of board.towns) assert.equal(board.cells[town.cell]!.province, town.province);
    assert.equal(new Set(board.towns.map((t) => t.name)).size, 51);
    // Вся суша поделена, в море областей нет.
    assert.deepEqual(board.cells.filter((c) => c.province).map((c) => c.id), land);
  }
});

test('Ь5: у каждой области один владелец; малые страны стоят в trade.minors со спросом и без sells', () => {
  for (const world of worlds) {
    const { powers, minors } = politicsOf(world);
    const owned = [...Object.values(powers), ...Object.values(minors)].flatMap((r) => r.provinces);
    assert.deepEqual(owned.sort((a, b) => a - b), [...world.board.provinces.keys()]);
    assert.deepEqual(Object.keys(powers), world.options.powers);
    const trade = (world.options.modules!.trade as { minors: { id: string; buys: object; sells?: object }[] }).minors;
    assert.deepEqual(trade.map((m) => m.id), Object.keys(minors));
    assert.ok(trade.every((m) => Object.keys(m.buys).length > 0 && !('sells' in m)));
  }
});

test('Ь6: номер партии выбирает генератор; до части 3 он равен номеру мира', () => {
  for (const { seed, grid } of worlds) assert.equal(seed, grid.seed);
});
