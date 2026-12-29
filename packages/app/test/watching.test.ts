import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellInView } from '../src/watching.ts';
import { starTags, starsOf } from '../src/gleam.ts';
import { drawMarks, markParts } from '../src/mapMarks.ts';

const at = { left: -100, top: 0, cell: 50 };

test('Наблюдатель: клетка в окне или в клетке от края — видна, запас слоя за краем — нет', () => {
  // Окно 500×400: видны столбцы 2…11.
  assert.ok(cellInView(at, 500, 400, 0, 2, 0));
  assert.ok(cellInView(at, 500, 400, 0, 12, 3));
  assert.ok(!cellInView(at, 500, 400, 0, 15, 3));
  assert.ok(!cellInView(at, 500, 400, 0, 5, 10));
  assert.ok(cellInView(at, 500, 400, 0, 5, 10, 3));
});

test('Наблюдатель: на карте по кругу клетка видна и через шов', () => {
  assert.ok(!cellInView(at, 500, 400, 0, 39, 2));
  assert.ok(cellInView({ ...at, left: 0 }, 500, 400, 40, 39, 2));
});

test('Вспышки — каждая своей строкой: та же вспышка — та же строка, узел слоя остаётся', () => {
  const stars = starsOf([{ ore: 'diamonds', x: 2, y: 2, width: 0.6 }, { ore: 'gold', x: 4, y: 2, width: 0.6 }], { left: 0, top: 0, cell: 50 }, 500, 500, 0);
  const tags = starTags(stars);
  assert.equal(tags.length, stars.length);
  assert.deepEqual(starTags(stars.slice(1)), tags.slice(1));
  assert.ok(tags.at(-1)!.startsWith('<b class="sheen"'));
});

test('Отметки частями: вместе — те же отметки, другая выбранная клетка меняет одну часть', () => {
  const art = { portrait: () => ({ image: 'data:,', x: 1, y: 1, width: 1, height: 1 }), frames: () => null, townGlow: () => null, houseGlow: () => null, foot: () => null, ghost: () => null, outline: () => '' };
  const marks = { picked: '3,4', chosen: null, hints: [], orders: [], sleeping: [{ x: 1, y: 1, owner: 'a', kind: 'builder' }] };
  const [one, two] = [markParts(marks, 40, art), markParts({ ...marks, picked: '5,6' }, 40, art)];
  assert.equal(one.join(''), drawMarks(marks, 40, art));
  assert.deepEqual(one.map((part, n) => part !== two[n]).filter(Boolean).length, 1);
  assert.ok(one.some((part) => part.includes('app-nap')));
});
