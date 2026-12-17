import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng, streamSeed } from '../src/core/index.ts';
import { buildBoard, cellAt, distance, neighborCoords, provinceSign } from '../src/board/index.ts';
import { provinceNumber } from '../src/board/grid.ts';
import { loadExample } from './helpers.ts';

test('случайность: тот же номер и поток дают ту же последовательность, разные потоки — разную', () => {
  const draw = (seed: number, name: string) => {
    const rng = new Rng(streamSeed(seed, name));
    return Array.from({ length: 50 }, () => rng.int(1000));
  };
  assert.deepEqual(draw(7, 'trade'), draw(7, 'trade'));
  assert.notDeepEqual(draw(7, 'trade'), draw(7, 'combat'));
  assert.notDeepEqual(draw(7, 'trade'), draw(8, 'trade'));
  const rng = new Rng(1);
  for (let i = 0; i < 1000; i++) {
    const v = rng.float();
    assert.ok(v >= 0 && v < 1);
  }
});

test('соседи по Grid v1: чётный и нечётный ряд', () => {
  assert.deepEqual(neighborCoords(2, 2), [[1, 2], [3, 2], [1, 1], [2, 1], [1, 3], [2, 3]]);
  assert.deepEqual(neighborCoords(2, 1), [[1, 1], [3, 1], [2, 0], [3, 0], [2, 2], [3, 2]]);
});

test('расстояние между клетками совпадает с обходом по соседям', () => {
  const board = buildBoard(loadExample('portugal'));
  const from = cellAt(board, 4, 4)!;
  const steps = new Map([[from.id, 0]]);
  for (const id of steps.keys()) for (const n of board.cells[id]!.neighbors) if (!steps.has(n)) steps.set(n, steps.get(id)! + 1);
  assert.equal(steps.size, board.cells.filter((c) => c.terrain).length);
  for (const [id, n] of steps) assert.equal(distance(board, from, board.cells[id]!), n, `клетка ${id}`);
});

test('карта по кругу: столбцы 0 и w − 1 — соседи, расстояние — по короткой стороне; без edgeX карта плоская', () => {
  const grid = { version: 1, layout: 'staggered', w: 9, h: 4, seed: 1, cells: Array.from({ length: 4 }, () => '.'.repeat(9)) } as const;
  const flat = buildBoard(grid);
  const round = buildBoard({ ...grid, edgeX: 'wrap' });
  const near = (board: typeof flat, x: number, y: number) => cellAt(board, x, y)!.neighbors.map((n) => [board.cells[n]!.x, board.cells[n]!.y]);
  assert.deepEqual(near(flat, 0, 2), [[1, 2], [0, 1], [0, 3]]);
  assert.deepEqual(near(round, 0, 2), [[8, 2], [1, 2], [8, 1], [0, 1], [8, 3], [0, 3]]);
  assert.deepEqual(near(round, 8, 1), [[7, 1], [0, 1], [8, 0], [0, 0], [8, 2], [0, 2]]);
  for (const from of round.cells) {
    const steps = new Map([[from.id, 0]]);
    for (const id of steps.keys()) for (const n of round.cells[id]!.neighbors) if (!steps.has(n)) steps.set(n, steps.get(id)! + 1);
    for (const [id, n] of steps) assert.equal(distance(round, from, round.cells[id]!), n);
  }
});

test('карта Португалии: клетки, соседи, области, города', () => {
  const board = buildBoard(loadExample('portugal'));
  assert.equal(board.cells.length, 80);
  const lisbon = board.towns.find((t) => t.capital);
  assert.equal(lisbon?.name, 'Lisbon');
  assert.equal(board.cells[lisbon!.cell]?.province, 1);
  assert.deepEqual([...board.provinces.keys()], [1, 2, 3, 4, 5]);
  assert.equal(board.provinces.get(1)?.town, lisbon!.cell);

  // соседство симметрично, клеток "?" нет ни среди соседей, ни у них самих
  for (const cell of board.cells) {
    if (!cell.terrain) assert.equal(cell.neighbors.length, 0);
    for (const n of cell.neighbors) {
      assert.ok(board.cells[n]?.terrain);
      assert.ok(board.cells[n]!.neighbors.includes(cell.id));
    }
  }
  const inner = cellAt(board, 4, 4)!;
  assert.equal(inner.neighbors.length, 6);
  assert.ok(inner.river);
  assert.equal(cellAt(board, 9, 1)?.terrain, null);
});

test('сетка с ошибкой отклоняется', () => {
  const grid = loadExample('basic');
  assert.throws(() => buildBoard({ ...grid, cells: ['~~..', '~.gX', '~.MM'] }), /cells/);
  assert.throws(() => buildBoard({ ...grid, edgeX: 'round' as 'wrap' }), /edgeX/);
  assert.throws(() => buildBoard({ ...grid, layout: 'square' as 'staggered' }), /staggered/);
});

test('Ь36: номер области — один знак: 9, a, z, A, Z, À, ÿ — это 9, 10, 35, 36, 61, 62, 123', () => {
  const board = buildBoard({ ...loadExample('basic'), w: 8, h: 1, cells: ['gggggggg'], provinces: ['9azAZ0Àÿ'], towns: [], rivers: [] });
  assert.deepEqual(board.cells.map((c) => c.province), [9, 10, 35, 36, 61, 0, 62, 123]);
  assert.deepEqual([...board.provinces.keys()], [9, 10, 35, 36, 61, 62, 123]);
  assert.throws(() => buildBoard({ ...loadExample('basic'), w: 1, h: 1, cells: ['g'], provinces: ['-'], towns: [] }), /provinces/);
  assert.throws(() => buildBoard({ ...loadExample('basic'), w: 1, h: 1, cells: ['g'], provinces: ['×'], towns: [] }), /provinces/);
  for (let number = 0; number <= 123; number++) assert.equal(provinceNumber(provinceSign(number)), number);
});
