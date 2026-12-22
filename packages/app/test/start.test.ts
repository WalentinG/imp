import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenBy } from '@imp/rules';
import { shelfOf } from '../src/economyNeeds.ts';
import { begin } from '../src/party.ts';
import { accusative, giftOf } from '../src/startCountry.ts';
import { landOf } from '../src/startLand.ts';
import { findWorld } from './world.ts';

test('Начало: набор страны — тот, с которым начнётся партия', () => {
  const found = findWorld(1);
  const spain = giftOf(found, 'spain');
  assert.deepEqual(spain.regiments, ['pikemen']);
  assert.deepEqual(giftOf(found, 'france').regiments, [], 'общие полки (Ь37) набором не считаются');
  assert.deepEqual(giftOf(found, 'england').ships, ['carrack']);
  assert.deepEqual(giftOf(found, 'france').techs, ['landEnclosure']);
  const seen = seenBy(begin(found, 'spain').game, 'spain');
  const shelf = shelfOf(seen, 'spain') as Record<string, number>;
  for (const [good, n] of Object.entries(spain.goods)) if (good !== 'money') assert.ok(shelf[good]! >= n, good);
});

test('Начало: земля страны — клетки карты мира по видам, «много / мало» по Ь18', () => {
  const found = findWorld(1);
  const game = begin(found, 'england').game;
  const land = landOf(game, 'england');
  assert.equal(land.kinds.reduce((sum, k) => sum + k.cells, 0), land.cells);
  assert.equal(land.provinces, 4);
  assert.deepEqual([land.much, land.little], ['F', 'g']);
  assert.deepEqual(land.neighbors, [], 'Англия в мире 1 — остров');
  assert.ok(landOf(game, 'spain').neighbors.includes('portugal'));
  assert.equal(accusative('Англия'), 'Англию');
});
