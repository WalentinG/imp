// Ь14, Ь15, Ь17–Ь20: минимум у столицы, доли местности, уклон, пятна.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CellId } from '@imp/rules/board';
import { randomOf } from '../src/random.ts';
import { CODES, SHARES, TILT, drawCounts, type Code } from '../src/shares.ts';
import { worlds, type Country, type Made } from './maps.ts';

const code = ({ board }: Made, id: CellId): string => board.cells[id]!.code;
const share = (world: Made, { cells }: Country, of: Code): number => cells.filter((id) => code(world, id) === of).length / cells.length;
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
const powersOf = ({ countries }: Made): Country[] => countries.filter((c) => c.power);

test('Ь14: шесть клеток вокруг столицы державы дают не меньше 6 еды', () => {
  for (const world of worlds)
    for (const { capital } of powersOf(world)) {
      const food = world.board.cells[capital]!.neighbors.map((id) => {
        const { terrain, river } = world.board.cells[id]!;
        return Number(terrain!.water || river) + Number('gp'.includes(code(world, id)));
      });
      assert.ok(food.reduce((a, b) => a + b, 0) >= 6);
    }
});

test('Ь15: не дальше трёх шагов от столицы, вне её кольца, есть два леса и одни плодородные холмы', () => {
  for (const world of worlds)
    for (const { capital, cells } of powersOf(world)) {
      const own = new Set(cells);
      const far = new Map([[capital, 0]]);
      for (const [id, steps] of far) for (const n of world.board.cells[id]!.neighbors) if (own.has(n) && !far.has(n)) far.set(n, steps + 1);
      const near = [...far].filter(([, steps]) => steps === 2 || steps === 3).map(([id]) => code(world, id));
      assert.ok(near.filter((c) => c === 'F').length >= 2 && near.includes('h'));
    }
});

test('Ь17: доли местности в среднем по малым странам — как в таблице', () => {
  for (const of of CODES) {
    const real = 100 * mean(worlds.flatMap((world) => world.countries.filter((c) => !c.power).map((c) => share(world, c, of))));
    assert.ok(Math.abs(real - SHARES[of]) < 1, `${of}: ${real}`);
  }
});

test('Ь18: на каждой карте у державы её «много» выше средней доли по державам, а «мало» ниже, но не пусто', () => {
  for (const world of worlds)
    for (const power of powersOf(world)) {
      const { much, little } = TILT[power.name]!;
      const usual = (of: Code): number => mean(powersOf(world).map((p) => share(world, p, of)));
      assert.ok(share(world, power, much) > usual(much) && share(world, power, little) < usual(little), power.name);
      // Путь открыт каждому: любая местность есть у любой державы.
      for (const of of CODES) assert.ok(share(world, power, of) > 0, `${power.name}: нет ${of}`);
    }
  // И уклон слабый: в среднем «много» не больше чем в полтора раза выше обычного.
  for (const [name, { much }] of Object.entries(TILT)) {
    const lean = mean(worlds.map((world) => share(world, world.countries.find((c) => c.name === name)!, much))) / (SHARES[much] / 100);
    assert.ok(lean > 1.2 && lean < 1.55, `${name}: ${lean}`);
  }
});

test('Ь19: доли каждый раз другие: у страны без уклона — в пределах ±15% до приведения к 100%', () => {
  const size = 100_000;
  const seen = Array.from({ length: 200 }, (_, n) => drawCounts(randomOf(n, 'test'), new Map([['alba', size]])).get('alba')!);
  for (const of of CODES) {
    const lean = seen.map((counts) => counts[of] / size / (SHARES[of] / 100));
    // 1,15 / 0,85 — предел, если все остальные доли упали.
    assert.ok(Math.min(...lean) > 0.85 / 1.15 && Math.max(...lean) < 1.15 / 0.85);
    assert.ok(Math.max(...lean) - Math.min(...lean) > 0.2);
  }
});

test('Ь20: клетки одного вида лежат пятнами: соседи одинаковы вдвое чаще, чем вразброс', () => {
  for (const world of worlds) {
    const pairs = world.land.flatMap((id) => world.board.cells[id]!.neighbors.filter((n) => code(world, n) !== '~').map((n) => code(world, n) === code(world, id)));
    const chance = CODES.reduce((sum, of) => sum + (world.land.filter((id) => code(world, id) === of).length / world.land.length) ** 2, 0);
    assert.ok(pairs.filter(Boolean).length / pairs.length > 2 * chance);
  }
});
