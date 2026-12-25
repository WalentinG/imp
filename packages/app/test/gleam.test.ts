import assert from 'node:assert/strict';
import { test } from 'node:test';
import { starsOf } from '../src/gleam.ts';

const at = { left: 0, top: 0, cell: 50 };
const find = (ore: string, x: number, y: number) => ({ ore, x, y, width: 0.6 });

test('Отзыв автора: на карте сверкают только драгоценности, что за краем — нет', () => {
  assert.equal(starsOf([find('iron', 2, 2), find('coal', 3, 3)], at, 500, 500, 0).length, 0);
  const one = starsOf([find('diamonds', 2, 2)], at, 500, 500, 0);
  assert.ok(one.length > 1 && one.every((s) => Math.abs(s.left - 100) < 15 && Math.abs(s.top - 100) < 15));
  assert.equal(starsOf([find('diamonds', 40, 2)], at, 500, 500, 0).length, 0);
  assert.equal(starsOf([find('gems', 2, 2)], at, 500, 500, 0).length, one.length);
  for (const metal of ['gold', 'silver']) assert.deepEqual(starsOf([find(metal, 2, 2)], at, 500, 500, 0).map((s) => s.metal), [metal]);
});

test('На карте по кругу алмаз сверкает и за швом', () => {
  assert.equal(starsOf([find('diamonds', 40, 2)], at, 500, 500, 38).length, starsOf([find('diamonds', 2, 2)], at, 500, 500, 0).length);
});
