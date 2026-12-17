// Ь1–Ь6: что на входе и на выходе. Все сто миров — одна и та же выборка test/maps.ts.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Refusal, makeWorld } from '../src/index.ts';
import { makeLand } from '../src/land.ts';
import { randomOf } from '../src/random.ts';
import { politicsOf, refusals, worlds } from './maps.ts';

/** checkGrid из atlas: его файл — кусок страницы, а не модуль, поэтому читается текстом. */
const checkGrid = new Function(`${readFileSync(new URL('../../atlas/src/grid.js', import.meta.url), 'utf8')};return checkGrid`)() as (grid: unknown) => void;

test('Ь1: тот же номер даёт тот же мир до знака, другой — другой; номер — целое число', () => {
  for (const { seed, grid, options, report } of worlds.slice(0, 10)) assert.equal(JSON.stringify(makeWorld(report.world)), JSON.stringify({ grid, options, seed, report }));
  assert.equal(new Set(worlds.map(({ grid }) => grid.provinces!.join())).size, worlds.length);
  assert.throws(() => makeWorld(1.5), /целое число/);
});

test('Ь2: сто номеров подряд дают карту или понятный отказ; карту принимают createGame и checkGrid', () => {
  assert.equal(worlds.length + refusals.length, 100);
  assert.ok(worlds.length >= 80, `карт ${worlds.length}`);
  for (const text of refusals) assert.match(text, /^Мир \d+: .*[а-я]/);
  // createGame уже принял каждую карту в maps.ts.
  // Новых видов клеток checkGrid из atlas ещё не знает (задача мира): для него они — равнина.
  for (const { grid } of worlds) checkGrid({ ...grid, cells: grid.cells.map((row) => row.replace(/[utcnid]/g, '.')) });
});

test('Ь2: если суше не хватило места, это отказ с причиной', () => {
  assert.throws(() => makeLand(randomOf(1, 'land'), 2000), (error) => error instanceof Refusal && /не хватило места/.test(error.message));
});

test('Ь3: в сетке только земля, игровых слоёв нет', () => {
  for (const { grid } of worlds) assert.deepEqual(Object.keys(grid).sort(), ['cells', 'edgeX', 'h', 'layout', 'provinces', 'rivers', 'seed', 'towns', 'version', 'w']);
});

test('Ь4: областей 51 в Старом Свете, номера 1–51, и пятьдесят в Новом, 52–101; в каждой ровно один город', () => {
  const numbers = Array.from({ length: 101 }, (_, i) => i + 1);
  for (const { board, countries } of worlds) {
    assert.deepEqual(countries.flatMap((c) => c.provinces), numbers.slice(0, 51));
    assert.deepEqual([...board.provinces.keys()].sort((a, b) => a - b), numbers);
    assert.deepEqual(board.towns.map((t) => t.province).sort((a, b) => a - b), numbers);
    for (const town of board.towns) assert.equal(board.cells[town.cell]!.province, town.province);
    assert.equal(new Set(board.towns.map((t) => t.name)).size, 101);
    // Вся суша поделена, в море областей нет.
    assert.deepEqual(board.cells.filter((c) => c.province).map((c) => c.id), board.cells.filter((c) => !c.terrain!.water).map((c) => c.id));
  }
});

test('Ь5: у каждой области один владелец; малые страны стоят в trade.minors со спросом и без sells', () => {
  for (const world of worlds) {
    const { powers, minors, tribes } = politicsOf(world);
    const owned = [...Object.values(powers), ...Object.values(minors), ...Object.values(tribes)].flatMap((r) => r.provinces);
    assert.deepEqual(owned.sort((a, b) => a - b), [...world.board.provinces.keys()].sort((a, b) => a - b));
    assert.deepEqual(Object.keys(powers), world.options.powers);
    const trade = (world.options.modules!.trade as { minors: { id: string; buys: object; sells?: object }[] }).minors;
    assert.deepEqual(trade.map((m) => m.id), [...Object.keys(minors), ...Object.keys(tribes)]);
    assert.ok(trade.every((m) => Object.keys(m.buys).length > 0 && !('sells' in m)));
  }
});

test('Ь6: номер партии выбирает генератор, а в сетке — номер взятого мира', () => {
  for (const { seed, grid, report } of worlds) assert.ok(Number.isInteger(seed) && seed >= 1 && grid.seed === report.world);
  assert.ok(new Set(worlds.map(({ seed }) => seed)).size > 1);
});
