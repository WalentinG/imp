import assert from 'node:assert/strict';
import { test } from 'node:test';
import { briefName } from '../src/forceBrief.ts';

test('Низкая строка войск: один вид — его имя, разные — общее слово, число — от двух', () => {
  assert.equal(briefName(['каракка'], 'корабли'), 'Каракка');
  assert.equal(briefName(['каракка', 'каракка'], 'корабли'), 'Каракка ×2');
  assert.equal(briefName(['каракка', 'флейт', 'флейт'], 'корабли'), 'Корабли ×3');
});
