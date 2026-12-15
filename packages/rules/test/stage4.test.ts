// Приёмка этапа 4: шесть ботов («Свод правил — торговля», раздел 13, часть 4б).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn } from '../src/index.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { SIX, six } from './six.ts';

test('карта 4б: каждая держава получает за ход одно и то же — 2 зерна, 2 мяса, 3 рыбы, 1 шерсть', () => {
  let game = six();
  for (let n = 1; n <= 3; n++) {
    const result = resolveTurn(game, []);
    game = result.game;
    const shipped = result.events.filter((e) => e.type === 'transport/shipped').map((e) => e.data as Shipment);
    assert.deepEqual(shipped.map((s) => s.power), [...SIX]);
    for (const { byLand, holdsUsed } of shipped) {
      assert.deepEqual(byLand, { grain: 2, meat: 2, wool: 1, fish: 3 });
      assert.equal(holdsUsed, 0); // трюмы целиком свободны для торговли
    }
  }
});
