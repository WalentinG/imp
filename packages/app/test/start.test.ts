import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy } from '@imp/rules';
import { shelfOf } from '../src/economyNeeds.ts';
import { begin, findWorld } from '../src/party.ts';
import { giftOf } from '../src/startCountry.ts';

test('Начало: набор страны — тот, с которым начнётся партия', () => {
  const found = findWorld(1);
  const spain = giftOf(found, 'spain');
  assert.deepEqual(spain.regiments, ['pikemen', 'pikemen']);
  assert.deepEqual(giftOf(found, 'england').ships, ['carrack']);
  assert.deepEqual(giftOf(found, 'france').techs, ['landEnclosure']);
  const seen = seenBy(begin(found, 'spain').game, 'spain');
  const shelf = shelfOf(seen, 'spain') as Record<string, number>;
  for (const [good, n] of Object.entries(spain.goods)) if (good !== 'money') assert.ok(shelf[good]! >= n, good);
});
