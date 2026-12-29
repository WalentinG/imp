import assert from 'node:assert/strict';
import test from 'node:test';
import { clearOf, freeMiddle, into } from '../src/mapRoom.ts';

const strip = { left: 12, top: 10, right: 260, bottom: 50 };
const dock = { left: 400, top: 800, right: 1040, bottom: 892 };

test('Середина свободного места: строка сверху и рамка снизу не в счёт', () => {
  assert.deepEqual(freeMiddle(1440, 900, []), { x: 720, y: 450 });
  assert.deepEqual(freeMiddle(1440, 900, [dock]), { x: 720, y: 400 });
  assert.deepEqual(freeMiddle(390, 600, [strip]), { x: 195, y: 325 });
});

test('Клетка под строкой уходит вниз, под рамкой — вверх, открытая остаётся на месте', () => {
  const over = [strip, dock];
  assert.deepEqual(clearOf({ x: 100, y: 40 }, 45, 900, over), { x: 0, y: 55 });
  assert.deepEqual(clearOf({ x: 700, y: 850 }, 45, 900, over), { x: 0, y: -95 });
  assert.deepEqual(clearOf({ x: 1200, y: 500 }, 45, 900, over), { x: 0, y: 0 });
});

test('Клетка у края окна входит в него целиком, видимая стоит', () => {
  assert.deepEqual([into(10, 40, 900), into(890, 40, 900), into(450, 40, 900)], [14, -14, 0]);
});
