import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regimentStats, shipStats } from '../src/forceFacts.ts';

test('«Найм»: свойства полка и корабля — числа таблиц движка', () => {
  assert.equal(regimentStats('pikemen').map((s) => s.n).join(), '0,5,1,5,3');
  assert.equal(shipStats('carrack').map((s) => s.n).join(), '2,4,25,3,3');
});
