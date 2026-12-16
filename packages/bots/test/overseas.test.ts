// Колонизатор и воин с флотом («Свод правил — новый свет», часть 9д): каждый ход по отдельности. Партии целиком — newWorld.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGame, resolveTurn, saveGame, seenBy, validate, type Game, type Order } from '@imp/rules';
import { minorsLeft, tribesOnMap, type PoliticsState } from '@imp/rules/modules/politics';
import { SIX } from '../../rules/test/six.ts';
import { newWorld } from '../../rules/test/newWorld.ts';
import { colonist, warrior } from '../src/index.ts';

test('правила принимают все приказы ботов, память им не нужна, а колонизатор не воюет, пока есть независимые страны', () => {
  const mine: readonly string[] = SIX.filter((_, i) => i % 2 === 0);
  let game: Game = newWorld(5);
  for (let i = 0; i < 60; i++) {
    const given: Order[] = [];
    for (const power of SIX) {
      const bot = mine.includes(power) ? colonist : warrior;
      const orders = bot(seenBy(game, power), power);
      for (const order of orders) assert.ok(validate(game, order).ok, `ход ${game.state.turn}: ${JSON.stringify(order)}`);
      if (i % 10 === 9) assert.deepEqual(bot(seenBy(loadGame(saveGame(game)), power), power), orders);
      const left = minorsLeft(game.state.settings, game.state.modules.politics as PoliticsState).filter((m) => !tribesOnMap(game.state.settings).includes(m));
      if (mine.includes(power) && left.length) assert.deepEqual(orders.filter((o) => o.order === 'war' || o.order === 'attack'), []);
      given.push(...orders);
    }
    game = resolveTurn(game, given).game;
  }
});
