// Отметки поверх карты: что нарисовано, а чего нет. Строки SVG, без страницы.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawMarks, type Marks } from '../src/mapMarks.ts';

const none: Marks = { picked: null, chosen: null, hints: [], orders: [] };
const portrait = { image: 'data:,', x: 1, y: 1, width: 2, height: 2 };
const chosen = { x: 2, y: 2, owner: 'england', kind: 'builder' };

test('Отзыв автора: выбранный отряд — крупная фигура вместо рамки; другая клетка остаётся в рамке', () => {
  const own = drawMarks({ ...none, picked: '2,2', chosen }, 40, portrait);
  assert.ok(own.includes('app-chosen') && !own.includes('app-picked'));
  const away = drawMarks({ ...none, picked: '5,5', chosen }, 40, portrait);
  assert.ok(away.includes('app-chosen') && away.includes('app-picked'));
  assert.ok(drawMarks({ ...none, picked: '2,2', chosen }, 40, null).includes('app-picked'));
});

test('Отзыв автора: у перехода стрелки нет — ни на клетках выбора, ни после приказа', () => {
  const hint = drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'move' }] }, 40);
  assert.ok(hint.includes('<rect') && !hint.includes('<circle') && !hint.includes('<path'));
  for (const sign of ['move', 'march']) assert.equal(drawMarks({ ...none, orders: [{ from: { x: 1, y: 1 }, to: { x: 4, y: 1 }, sign, key: 'unit', names: ['a'] }] }, 40), '');
  assert.ok(drawMarks({ ...none, hints: [{ x: 1, y: 1, sign: 'road' }] }, 40).includes('<circle'));
});
