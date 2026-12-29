import assert from 'node:assert/strict';
import { test } from 'node:test';
import { begin, endTurn, loadParty, saveParty } from '../src/party.ts';
import { isNews, toldOf } from '../src/told.ts';
import { findWorld } from './world.ts';

test('Перед концом хода: простой говорится один раз, а кончился и начался снова — опять', () => {
  const idle = [{ id: 'workers', count: 4 }, { id: 'science', count: 2 }, { id: 'unit-7' }];
  const told = toldOf(idle);
  assert.ok(idle.every((s) => isNews(s, {}) && !isNews(s, told)));
  assert.ok(!isNews({ id: 'workers', count: 6 }, told));
  assert.ok(isNews({ id: 'unit-8' }, told), 'другой отряд');
  assert.ok(isNews({ id: 'workers', count: 4 }, toldOf([])), 'в прошлый ход были заняты');
});

test('Перед концом хода: место в науке освободилось — сказать снова', () => {
  assert.ok(isNews({ id: 'science', count: 3 }, toldOf([{ id: 'science', count: 2 }])));
});

test('Перед концом хода: о потерях — каждый ход', () => {
  for (const id of ['threat', 'hungry', 'food', 'capital', 'debt']) assert.ok(isNews({ id, count: 1 }, toldOf([{ id, count: 1 }])), id);
});

test('Перед концом хода: сказанное переживает ход и запись', () => {
  const next = endTurn({ ...begin(findWorld(1), 'england'), told: { workers: 4 } });
  assert.deepEqual(loadParty(saveParty(next)).told, { workers: 4 });
});
