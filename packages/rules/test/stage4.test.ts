// Приёмка этапа 4: шесть ботов («Свод правил — торговля», раздел 13, часть 4б).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, saveGame, validate, type Game, type Order } from '../src/index.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { MINORS, WOOL_SELLER, bot } from './bot.ts';
import { patch, stocked, trd } from './helpers.ts';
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

const planOf = (orders: Order[], name: string): any => orders.find((o) => o.order === name);
/** Партия, где из готового и сырья у Англии только goods. */
const bare = (goods: object): Game => stocked(six({ trade: { minors: MINORS } }), { england: { lumber: 0, castIron: 0, paper: 0, cloth: 0, ...goods } });
const priced = (game: Game, prices: object): Game => patch(game, 'trade', { ...trd(game), prices: { ...trd(game).prices, ...prices } });

test('бот: делает самый выгодный материал, остатком труда — следующий; готовое продаёт', () => {
  const game = priced(bare({ iron: 2, timber: 8, lumber: 3 }), { castIron: 300, paper: 260 });
  const orders = bot(game, 'england');
  assert.deepEqual(planOf(orders, 'produce').plan, { castIron: 1, paper: 1 });
  assert.deepEqual(planOf(orders, 'trade').offers, { lumber: 3 });
  for (const order of orders) assert.deepEqual(validate(game, order), { ok: true });
});

test('бот: первая заявка — сырьё под самый выгодный материал на весь труд, убыточное не покупает', () => {
  const bids = (prices: object): object => planOf(bot(priced(bare({}), prices), 'england'), 'trade').bids;
  assert.deepEqual(Object.entries(bids({ bronze: 300 })), [['copper', 2], ['tin', 2], ['timber', 4]]);
  const loss = { lumber: 150, paper: 150, castIron: 150, cloth: 150, bronze: 150 };
  assert.deepEqual(bids(loss), {});
  assert.deepEqual(bids({ ...loss, castIron: 210 }), { iron: 4 });
});

test('бот: продавец шерсти предлагает её и ткань не делает; партию бот не меняет', () => {
  const game = stocked(six(), { [WOOL_SELLER]: { wool: 3 } });
  const before = saveGame(game);
  const orders = bot(game, WOOL_SELLER);
  assert.equal(planOf(orders, 'trade').offers.wool, 3);
  assert.equal(planOf(orders, 'produce').plan.clothWool, undefined);
  assert.equal('wool' in planOf(orders, 'trade').bids, false);
  assert.deepEqual(bot(game, WOOL_SELLER), orders);
  assert.equal(saveGame(game), before);
});
