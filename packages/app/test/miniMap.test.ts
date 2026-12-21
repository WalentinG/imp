import assert from 'node:assert/strict';
import test from 'node:test';
import { openSpan } from '../src/miniMap.ts';

const land = (cols: readonly number[], rows: readonly number[]) => cols.flatMap((x) => rows.map((y) => ({ x, y })));

test('Мини-карта: только открытая суша с полем воды — без тёмной пустоты закрытого', () => {
  assert.deepEqual(openSpan(land([72, 112], [4, 30]), 140, 34, true), { x0: 69, cw: 47.5, y0: 1, ch: 33 });
  assert.deepEqual(openSpan(land([10, 20], [0, 5]), 40, 20, false), { x0: 7, cw: 17.5, y0: 0, ch: 9 });
});

test('Мини-карта по кругу: суша через край не рвётся', () => {
  const span = openSpan(land([2, 137], [10]), 140, 34, true);
  assert.equal(span.x0, 134);
  assert.equal(span.cw, 12.5);
});

test('Мини-карта: открыто всё — карта целиком', () => {
  assert.deepEqual(openSpan([], 140, 34, true), { x0: 0, cw: 140, y0: 0, ch: 34 });
});
