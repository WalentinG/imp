import assert from 'node:assert/strict';
import test from 'node:test';
import { clearOf, freeMiddle } from '../src/mapRoom.ts';

const card = { left: 1100, top: 12, right: 1428, bottom: 300 };
const dock = { left: 400, top: 800, right: 1040, bottom: 892 };

test('Середина свободного места: карточка справа и рамка снизу не в счёт', () => {
  assert.deepEqual(freeMiddle(1440, 900, []), { x: 720, y: 450 });
  assert.deepEqual(freeMiddle(1440, 900, [card, dock]), { x: 550, y: 400 });
});

test('Клетка под карточкой уходит влево, под рамкой — вверх, открытая остаётся на месте', () => {
  const over = [card, dock];
  assert.deepEqual(clearOf({ x: 1200, y: 100 }, 45, over), { x: -145, y: 0 });
  assert.deepEqual(clearOf({ x: 700, y: 850 }, 45, over), { x: 0, y: -95 });
  assert.deepEqual(clearOf({ x: 1200, y: 500 }, 45, over), { x: 0, y: 0 });
});
