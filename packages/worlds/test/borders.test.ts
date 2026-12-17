// Ь7–Ь13: суша, страны, области, города, реки.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distance, type CellId } from '@imp/rules/board';
import { SIZES } from '../src/plan.ts';
import { roomy, stretch } from '../src/shape.ts';
import { whole, worlds, type Made } from './maps.ts';

const steps = ({ board }: Made, a: CellId, b: CellId): number => distance(board, board.cells[a]!, board.cells[b]!);
const nearest = (world: Made, id: CellId, others: readonly CellId[]): number => Math.min(...others.map((o) => steps(world, id, o)));
const isSea = ({ board }: Made, id: CellId): boolean => board.cells[id]!.terrain!.water;

/** Клетки суши, до которых можно дойти от `from` по суше. */
function ashore(world: Made, from: CellId): Set<CellId> {
  const seen = new Set([from]);
  for (const id of seen) for (const n of world.board.cells[id]!.neighbors) if (!isSea(world, n)) seen.add(n);
  return seen;
}
const isleOf = (world: Made): Set<CellId> => ashore(world, world.countries.find((c) => c.name === 'england')!.capital);

test('Ь7: Старый Свет на поле 46 × 33 в сетке 140 × 33, замкнутой по кругу, суши около 720 клеток — материк и остров через пролив, у края море, озёр нет', () => {
  for (const world of worlds) {
    const { board, land } = world;
    assert.deepEqual([board.w, board.h, board.wrap], [140, 33, true]);
    assert.ok(land.every((id) => board.cells[id]!.x >= 70 && board.cells[id]!.x < 116));
    assert.ok(land.length >= 680 && land.length <= 740, `суши ${land.length}`);
    const isle = isleOf(world);
    const rest = land.filter((id) => !isle.has(id));
    assert.ok(rest.length > isle.size && whole(board, rest));
    assert.ok(rest.every((id) => nearest(world, id, [...isle]) > 2));
    assert.ok(whole(board, board.cells.filter((c) => c.terrain!.water).map((c) => c.id)));
    assert.ok(land.every((id) => board.cells[id]!.neighbors.length === 6));
  }
});

test('Ь42: Англия всегда на острове — одна или, на каких-то картах, с Альбой; чужих держав там нет', () => {
  const guests = worlds.map((world) => {
    const isle = isleOf(world);
    const here = world.countries.filter((c) => c.cells.some((id) => isle.has(id)));
    assert.equal(here.reduce((sum, c) => sum + c.cells.length, 0), isle.size);
    assert.deepEqual(here.filter((c) => c.power).map((c) => c.name), ['england']);
    assert.ok(here.every((c) => c.power || c.name === 'alba'));
    return here.length - 1;
  });
  assert.deepEqual([...new Set(guests)].sort(), [0, 1]);
  const shared = guests.filter((n) => n === 1).length;
  assert.ok(shared >= 15 && shared <= 50, `общих островов ${shared}`);
});

test('Ь8: на карте шесть держав и шесть малых стран', () => {
  for (const { countries } of worlds) assert.deepEqual([countries.filter((c) => c.power).length, countries.filter((c) => !c.power).length], [6, 6]);
});

test('Ь9: столицы держав на берегу и дальше друг от друга, чем с любой другой клетки своего берега; потом так же центры малых стран; Португалия — по Ь46', () => {
  for (const world of worlds) {
    const powers = world.countries.filter((c) => c.power && c.name !== 'portugal').map((c) => c.capital);
    const minors = world.countries.filter((c) => !c.power).map((c) => c.capital);
    const coast = world.land.filter((id) => world.board.cells[id]!.neighbors.some((n) => isSea(world, n)));
    const isle = isleOf(world);
    // Ь9: места, где у столицы не хватит земли Ь15, не годятся.
    const ground = (id: CellId): Set<CellId> => new Set(world.land.filter((other) => isle.has(other) === isle.has(id)));
    const [onIsle, onMainland] = [ground(powers.find((id) => isle.has(id))!), ground(powers.find((id) => !isle.has(id))!)];
    const settled = (points: CellId[], ground: readonly CellId[], taken: CellId[]): void => {
      for (const point of points) {
        const allowed = ground.filter((id) => isle.has(id) === isle.has(point));
        const others = [...taken, ...points.filter((p) => p !== point)];
        const room = nearest(world, point, others);
        assert.ok(allowed.includes(point) && allowed.every((id) => nearest(world, id, others) <= room));
      }
    };
    settled(powers, coast.filter((id) => roomy(isle.has(id) ? onIsle : onMainland, id)), []);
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

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
/** Среднее по мирам для одной страны. */
const average = (name: string, value: (world: Made, cells: readonly CellId[]) => number): number =>
  mean(worlds.map((world) => value(world, world.countries.find((c) => c.name === name)!.cells)));
/** На какой доле карт две страны граничат по суше. */
const together = (a: string, b: string): number =>
  mean(worlds.map(({ board, countries }) => {
    const other = new Set(countries.find((c) => c.name === b)!.cells);
    return Number(countries.find((c) => c.name === a)!.cells.some((id) => board.cells[id]!.neighbors.some((n) => other.has(n))));
  }));

test('Ь11: земля страны — одно целое', () => {
  for (const { board, countries } of worlds) for (const { cells } of countries) assert.ok(whole(board, cells));
});

test('Ь12: у Франции пять областей, у прочих держав по четыре, вместе 25; у малой страны 4–5, вместе 26', () => {
  for (const { board, countries } of worlds) {
    const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
    for (const c of countries) if (c.power) assert.equal(c.provinces.length, c.name === 'france' ? 5 : 4);
    const minors = countries.filter((c) => !c.power).map((c) => c.provinces.length);
    assert.ok(minors.every((n) => n >= 4 && n <= 5) && sum(minors) === 26);
    // Область цельная и не мелкая.
    for (const { cells } of countries.flatMap((c) => c.provinces).map((p) => board.provinces.get(p)!)) assert.ok(whole(board, cells) && cells.length >= 8);
  }
});

test('Ь43, Ь22: размер державы — по таблице, отклонение не больше 10%; Англию Ь22 не трогает — не больше трёх клеток', () => {
  for (const { countries } of worlds)
    for (const { name, power, cells } of countries) {
      if (!power) continue;
      const [provinces, size] = SIZES[name as keyof typeof SIZES];
      assert.ok(Math.abs(cells.length - provinces * size) <= (name === 'england' ? 3 : 0.1 * provinces * size), `${name}: ${cells.length}`);
    }
});

test('Ь44: настоящие соседи рядом чаще, чем случайные, но не всегда', () => {
  for (const [a, b] of [['france', 'flanders'], ['flanders', 'holland'], ['holland', 'denmark'], ['denmark', 'sweden'], ['france', 'bern'], ['bern', 'genoa'], ['genoa', 'corsica']] as const) {
    const share = together(a, b);
    assert.ok(share >= 0.5 && share < 1, `${a}–${b}: ${share}`);
  }
  // Столицы держав далеко друг от друга, поэтому эта пара труднее; случайно она выпадала на 5% карт.
  assert.ok(together('spain', 'france') >= 0.25);
});

test('Ь45: Франция и Голландия в среднем кучнее Швеции', () => {
  const form = (name: string): number => average(name, (_, cells) => stretch(new Set(cells)));
  assert.ok(form('sweden') > form('france') + 0.05 && form('sweden') > form('holland') + 0.05);
});

test('Ь46: Португалия граничит с Испанией, столица у моря и не ближе семи шагов от испанской; берега на клетку земли у неё больше, чем у Испании и Франции', () => {
  assert.equal(together('portugal', 'spain'), 1);
  for (const world of worlds) {
    const capital = (name: string): CellId => world.countries.find((c) => c.name === name)!.capital;
    assert.ok(steps(world, capital('portugal'), capital('spain')) >= 7);
  }
  const shore = (name: string): number => average(name, (world, cells) => cells.filter((id) => world.board.cells[id]!.neighbors.some((n) => isSea(world, n))).length / cells.length);
  for (const other of ['france', 'spain']) assert.ok(shore('portugal') > shore(other), `${other}: ${shore(other)} против ${shore('portugal')}`);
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
  }
});
