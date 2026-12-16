// Ь7–Ь13: суша, страны, области, города, реки.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distance, type CellId } from '@imp/rules/board';
import { whole, worlds, type Made } from './maps.ts';

const steps = ({ board }: Made, a: CellId, b: CellId): number => distance(board.cells[a]!, board.cells[b]!);
const nearest = (world: Made, id: CellId, others: readonly CellId[]): number => Math.min(...others.map((o) => steps(world, id, o)));
const isSea = ({ board }: Made, id: CellId): boolean => board.cells[id]!.terrain!.water;

test('Ь7: сетка 46 × 33, суши около 720 клеток одним материком, у края море, озёр нет', () => {
  for (const { board, land } of worlds) {
    assert.deepEqual([board.w, board.h], [46, 33]);
    assert.ok(land.length >= 720 && land.length <= 800, `суши ${land.length}`);
    assert.ok(whole(board, land));
    assert.ok(whole(board, board.cells.filter((c) => c.terrain!.water).map((c) => c.id)));
    assert.ok(land.every((id) => board.cells[id]!.neighbors.length === 6));
  }
});

test('Ь8: на карте шесть держав и шесть малых стран', () => {
  for (const { countries } of worlds) assert.deepEqual([countries.filter((c) => c.power).length, countries.filter((c) => !c.power).length], [6, 6]);
});

test('Ь9: столицы держав на берегу и дальше друг от друга, чем с любой другой клетки берега; потом так же центры малых стран', () => {
  for (const world of worlds) {
    const powers = world.countries.filter((c) => c.power).map((c) => c.capital);
    const minors = world.countries.filter((c) => !c.power).map((c) => c.capital);
    const coast = world.land.filter((id) => world.board.cells[id]!.neighbors.some((n) => isSea(world, n)));
    const settled = (points: CellId[], allowed: readonly CellId[], taken: CellId[]): void => {
      for (const point of points) {
        const others = [...taken, ...points.filter((p) => p !== point)];
        const room = nearest(world, point, others);
        assert.ok(allowed.includes(point) && allowed.every((id) => nearest(world, id, others) <= room));
      }
    };
    settled(powers, coast, []);
    settled(minors, world.land, powers);
    for (const point of powers) assert.ok(nearest(world, point, powers.filter((p) => p !== point)) >= 10);
  }
});

test('Ь10: столица державы на равнине у моря, вокруг — море или своя земля без городов', () => {
  for (const world of worlds)
    for (const { power, capital, cells } of world.countries) {
      if (!power) continue;
      assert.equal(world.board.cells[capital]!.code, '.');
      const around = world.board.cells[capital]!.neighbors;
      assert.ok(around.some((n) => isSea(world, n)));
      assert.ok(around.every((n) => isSea(world, n) || (cells.includes(n) && !world.board.towns.some((t) => t.cell === n))));
    }
});

test('Ь11: земля страны — одно целое, площади держав равны', () => {
  for (const { board, countries } of worlds) {
    for (const { cells } of countries) assert.ok(whole(board, cells));
    const sizes = countries.filter((c) => c.power).map((c) => c.cells.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 4, sizes.join());
  }
});

test('Ь12: у державы 3–5 областей, вместе 24, у малой страны 4–5, вместе 27; площадь державы от их числа не зависит', () => {
  const area: Record<number, number[]> = { 3: [], 4: [], 5: [] };
  for (const { board, countries, land } of worlds) {
    const counts = (power: boolean): number[] => countries.filter((c) => c.power === power).map((c) => c.provinces.length);
    const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
    assert.ok(counts(true).every((n) => n >= 3 && n <= 5) && sum(counts(true)) === 24);
    assert.ok(counts(false).every((n) => n >= 4 && n <= 5) && sum(counts(false)) === 27);
    for (const c of countries) if (c.power) area[c.provinces.length]!.push(c.cells.length / land.length);
    // Область цельная и не мелкая.
    for (const { cells } of board.provinces.values()) assert.ok(whole(board, cells) && cells.length >= 8);
  }
  const mean = Object.values(area).map((list) => list.reduce((a, b) => a + b, 0) / list.length);
  assert.ok(Math.max(...mean) / Math.min(...mean) < 1.02, mean.join());
});

test('Ь13: рек до девяти, от гор к морю кратчайшим путём, не через города', () => {
  for (const world of worlds) {
    const { board, grid } = world;
    const towns = new Set(board.towns.map((t) => t.cell));
    // Сколько шагов от клетки до моря, если обходить города.
    const depth = new Map(board.cells.filter((c) => c.terrain!.water).map((c) => [c.id, 0]));
    for (const [id, n] of depth) for (const next of board.cells[id]!.neighbors) if (!depth.has(next) && !towns.has(next)) depth.set(next, n + 1);
    assert.ok(grid.rivers!.length >= 1 && grid.rivers!.length <= 9);
    for (const path of grid.rivers!) {
      const river = path.map(([x, y]) => y * grid.w + x);
      assert.equal(board.cells[river[0]!]!.code, 'M');
      assert.ok(isSea(world, river.at(-1)!) && river.slice(0, -1).every((id) => !isSea(world, id) && !towns.has(id)));
      assert.ok(river.every((id, i) => !i || board.cells[id]!.neighbors.includes(river[i - 1]!)));
      assert.equal(river.length - 1, depth.get(river[0]!));
    }
    // Суша пока вся равнина, кроме истоков.
    assert.equal(world.land.filter((id) => board.cells[id]!.code !== '.').length, grid.rivers!.length);
  }
});
