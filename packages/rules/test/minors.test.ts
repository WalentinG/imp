// Малые страны: правила Б4, Ф4, Ф5, В1–В5 свода торговли, по одному тесту на правило; приёмка части 4а.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { START_PRICE, START_STOCK } from '../src/content/index.ts';
import { loadGame, resolveTurn, saveGame, type Game, type Order } from '../src/index.ts';
import type { Cut, Deal, Priced } from '../src/modules/trade/api.ts';
import { wants, type Minor } from '../src/modules/trade/minors.ts';
import { deal, duo, fleet, onTurn, patch, shelf, stocked, trd, trio, turn } from './helpers.ts';

const P = 'portugal';
const S = 'spain';
const SAXONY: Minor = { id: 'saxony', sells: { coal: 5 }, buys: { cloth: 3 } };
const game = (minors: Minor[] = [SAXONY], modules: object = {}): Game => duo({ trade: { minors }, ...modules });
const of = (g: Game, orders: Order[], type: string): any[] => resolveTurn(g, orders).events.filter((e) => e.type === type).map((e) => e.data);
const deals = (g: Game, orders: Order[] = []): string[] => (of(g, orders, 'trade/deal') as Deal[]).map((d) => `${d.seller}→${d.buyer} ${d.good} ${d.count}`);
const cuts = (g: Game, orders: Order[] = []): string[] => (of(g, orders, 'trade/cut') as Cut[]).map((c) => `${c.power} ${c.side} ${c.good} ${c.count}/${c.planned} ${c.reason}`);

test('раздел 4, пример: малая страна продаёт 5 угля, заявки 3 и 4 — первая получает 3, вторая 2, цена $104', () => {
  const g = onTurn(game(), 4); // первой идёт Португалия
  const orders = [deal(P, { coal: 3 }), deal(S, { coal: 4 })];
  assert.deepEqual(deals(g, orders), ['saxony→portugal coal 3', 'saxony→spain coal 2']);
  assert.equal(trd(turn(g, orders)).prices.coal, 104);
});

test('Б4: и продают, и покупают сначала державы в очереди Б3, потом малые страны в порядке настройки', () => {
  const three = stocked(trio({ trade: { minors: [SAXONY] } }), { [S]: { coal: 2 }, france: { coal: 2 } });
  const orders = [deal(P, { coal: 5 }), deal(S, {}, { coal: 2 }), deal('france', {}, { coal: 2 })];
  assert.deepEqual(deals(onTurn(three, 2), orders), ['spain→portugal coal 2', 'france→portugal coal 2', 'saxony→portugal coal 1']);
  assert.deepEqual(deals(onTurn(three, 3), orders), ['france→portugal coal 2', 'spain→portugal coal 2', 'saxony→portugal coal 1']);
  const g = stocked(game([{ id: 'b', sells: { coal: 1 }, buys: { cloth: 1 } }, { id: 'a', sells: { coal: 9 }, buys: { cloth: 9 } }]), { [S]: { coal: 2 } });
  assert.deepEqual(deals(g, [deal(P, { coal: 4 }), deal(S, {}, { coal: 2 })]), ['spain→portugal coal 2', 'b→portugal coal 1', 'a→portugal coal 1']);
  assert.deepEqual(deals(g, [deal(P, { cloth: 1 }), deal(S, {}, { cloth: 4 })]), ['spain→portugal cloth 1', 'spain→b cloth 1', 'spain→a cloth 2']);
});

test('Ф4: с малой страной везёт держава, покупает она или продаёт', () => {
  const g = game([SAXONY], fleet(4));
  // 3 трюма ушли на проданную ткань, на уголь остался 1.
  const orders = [deal(P, { coal: 4 }, { cloth: 3 })];
  assert.deepEqual(deals(g, orders), ['portugal→saxony cloth 3', 'saxony→portugal coal 1']);
  assert.deepEqual(cuts(g, orders), ['portugal bid coal 1/4 holds']);
  // Продаже тоже может не хватить трюмов: страна просит и бумагу, но они кончились на ткани.
  const more = game([{ id: 'saxony', buys: { cloth: 3, paper: 3 } }], fleet(4));
  const both = [deal(P, {}, { cloth: 3, paper: 3 })];
  assert.deepEqual(deals(more, both), ['portugal→saxony cloth 3', 'portugal→saxony paper 1']);
  assert.deepEqual(cuts(more, both), ['portugal offer paper 1/3 holds']);
});

test('Ф5: малые страны друг с другом не торгуют, но спрос и предложение считаются', () => {
  const g = game([{ id: 'saxony', sells: { coal: 5 } }, { id: 'ulm', buys: { coal: 3 } }]);
  assert.deepEqual(deals(g), []);
  assert.deepEqual(of(g, [], 'trade/priced') as Priced[], [{ good: 'coal', from: 100, to: 96, demand: 3, supply: 5 }]);
});

test('В1: малая страна — запись в настройке; склада, казны и рабочих у неё нет', () => {
  const g = turn(game(), [deal(P, { coal: 2 })]);
  for (const id of ['stock', 'industry', 'transport', 'politics', 'trade']) assert.ok(!JSON.stringify(g.state.modules[id]).includes('saxony'), id);
  assert.throws(() => game([{ id: P }]), /занято/);
  assert.throws(() => game([SAXONY, SAXONY]), /занято/);
  assert.throws(() => game([{ id: 'saxony', sells: { grain: 1 } as object }]), /saxony: товаром grain не торгуют/);
});

test('В2: каждый ход предлагает весь список продаж; непроданное пропадает', () => {
  const g = turn(turn(game()));
  assert.deepEqual(deals(g, [deal(P, { coal: 6 })]), ['saxony→portugal coal 5']);
  const next = turn(g, [deal(P, { coal: 6 })]);
  assert.deepEqual(deals(next), ['saxony→portugal coal 5']);
});

test('В3: покупает тем меньше, чем дороже: число × стартовая цена / нынешняя, половина вверх', () => {
  const at = (price: number): number => wants(SAXONY, 'cloth', price);
  assert.deepEqual([at(250), at(125), at(500), at(300), at(310)], [3, 6, 2, 3, 2]); // 3; 6; 1,5; 2,5; 2,42
  const g = game();
  const dear = patch(g, 'trade', { ...trd(g), prices: { ...trd(g).prices, cloth: 500 } });
  assert.deepEqual(deals(dear, [deal(P, {}, { cloth: 4 })]), ['portugal→saxony cloth 2']);
});

test('В4: деньги у малых стран не кончаются', () => {
  let g = stocked(game(), { [P]: { cloth: 500, money: 0 } });
  let earned = 0;
  for (let i = 0; i < 25; i++) {
    const result = resolveTurn(g, i ? [] : [deal(P, {}, { cloth: 6 })]);
    const sold = result.events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);
    assert.equal(sold.length, 1, `ход ${i + 1}`);
    earned += sold[0]!.count * sold[0]!.price;
    g = result.game;
  }
  assert.equal(shelf(g).money, earned);
});

test('В5: без настройки малых стран нет', () => {
  assert.deepEqual(deals(duo(), [deal(P, { coal: 2 }, { cloth: 4 })]), []);
  assert.equal(trd(turn(duo())).prices.coal, START_PRICE.coal);
});

test('приёмка части 4а: партия с планом торговли через сохранение совпадает точь-в-точь', () => {
  // Еды на все 20 ходов: корабли едят (Щ6), а без них трюмов нет.
  const start = (): Game => game([{ id: 'saxony', sells: { coal: 5, wool: 4, timber: 4 }, buys: { cloth: 3, paper: 2 } }], { stock: { start: { ...START_STOCK, grain: 200 } } });
  const script: Record<number, Order[]> = {
    1: [deal(P, { wool: 2, timber: 2 }), deal(S, { wool: 2 }, { paper: 2 })],
    2: [{ power: P, order: 'produce', plan: { clothWool: 1, paper: 1 } }],
    3: [deal(P, { wool: 2, timber: 2 }, { cloth: 1, paper: 1 }), deal(S, { cloth: 1 }, { wool: 2 })],
    12: [deal(S, { coal: 2 })],
  };
  const play = (saving: boolean): { game: Game; events: unknown[] } => {
    let g = start();
    const events: unknown[] = [];
    for (let n = 1; n <= 20; n++) {
      const result = resolveTurn(saving ? loadGame(saveGame(g)) : g, script[n] ?? []);
      events.push(...result.events);
      g = result.game;
    }
    return { game: g, events };
  };
  const straight = play(false);
  const saved = play(true);
  assert.equal(saveGame(saved.game), saveGame(straight.game));
  assert.deepEqual(saved.events, straight.events);
  const all = straight.events as { type: string; data: any }[];
  assert.deepEqual(all.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  const pairs = all.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);
  assert.ok(pairs.some((d) => d.seller === 'saxony') && pairs.some((d) => d.buyer === 'saxony'));
  assert.ok(pairs.some((d) => d.seller === S && d.buyer === P) || pairs.some((d) => d.seller === P && d.buyer === S));
  for (const power of [P, S]) assert.ok(Object.values(shelf(straight.game, power)).every((n) => n >= 0));
});
