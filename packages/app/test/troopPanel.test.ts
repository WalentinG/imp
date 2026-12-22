import assert from 'node:assert/strict';
import { test } from 'node:test';
import { briefCount, briefName } from '../src/troopPanel.ts';

test('Низкая строка войск: один вид — его имя, разные — общее слово; число — от двух или «2 из 3»', () => {
  assert.equal(briefName(['каракка', 'каракка'], 'корабли'), 'Каракка');
  assert.equal(briefName(['каракка', 'флейт'], 'корабли'), 'Корабли');
  assert.deepEqual([briefCount(1, 1), briefCount(3, 3), briefCount(2, 3)], ['', '×3', '2 из 3']);
});
