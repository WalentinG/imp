import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kindState, holdsText } from '../src/forceCard.ts';
import { briefCount, briefName } from '../src/troopPanel.ts';

test('Низкая строка войск: один вид — его имя, разные — общее слово; число — от двух или «2 из 3»', () => {
  assert.equal(briefName(['каракка', 'каракка'], 'корабли'), 'Каракка');
  assert.equal(briefName(['каракка', 'флейт'], 'корабли'), 'Корабли');
  assert.deepEqual([briefCount(1, 1), briefCount(3, 3), briefCount(2, 3)], ['', '×3', '2 из 3']);
});

test('Строка вида: спящих и разбитых видно словом; все бодры и целы — пусто', () => {
  assert.deepEqual([kindState(0, 0), kindState(1, 0), kindState(2, 1), kindState(0, 2)], ['', 'спит 1', 'спят 2 · разбит 1', 'разбиты 2']);
});

test('Щ44: трюмы словами: 1 трюм, 3 трюма, 6 трюмов', () => {
  assert.deepEqual([1, 3, 6].map(holdsText), ['1 трюм', '3 трюма', '6 трюмов']);
});
