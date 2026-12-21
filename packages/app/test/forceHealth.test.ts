import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthTone, regimentHealth, shipHealth } from '../src/forceHealth.ts';

test('Ш14, Щ7: плитка показывает силу полка и целость корабля', () => {
  assert.deepEqual(regimentHealth({ losses: 0, points: 0 }), { strength: 100, medals: 0 });
  assert.equal(regimentHealth({ losses: 20, points: 0 }).strength, 60, 'без медалей сила убывает вдвое быстрее потерь');
  assert.deepEqual(shipHealth({ damage: 30, points: 0 }), { strength: 70, medals: 0 });
  assert.deepEqual([healthTone(100), healthTone(50), healthTone(10)], ['good', 'worn', 'low']);
});
