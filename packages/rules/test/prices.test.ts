// Цены: правила Ц1–Ц6 свода торговли, по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { START_PRICE, TRADE_GOODS } from '../src/content/index.ts';
import { resolveTurn, type Game, type Order } from '../src/index.ts';
import type { Deal, Priced } from '../src/modules/trade/api.ts';
import { deal, onTurn, shelf, stocked, trd, trio, turn } from './helpers.ts';

const P = 'portugal';
const S = 'spain';
const F = 'france';
const events = (game: Game, orders: Order[], type: string): any[] => resolveTurn(game, orders).events.filter((e) => e.type === type).map((e) => e.data);
const priced = (game: Game, orders: Order[]): Priced => events(game, orders, 'trade/priced')[0];
/** Угля у Испании вдоволь, денег у всех тоже. */
// Еды на 30 ходов с запасом: корабли едят (Щ6), а без них трюмов нет.
const rich = (): Game => stocked(trio(), { [S]: { coal: 100, grain: 999 }, [P]: { money: 99999, grain: 999 }, [F]: { money: 99999, grain: 999 } });
const dearer = [deal(P, { coal: 2 }), deal(S, {}, { coal: 1 })];
const cheaper = [deal(S, {}, { coal: 1 })];
const coal = (game: Game): number => trd(game).prices.coal;

test('Ц1: стартовая цена сырья $100, материалов и лошадей $250', () => {
  const { prices } = trd(trio());
  const raw = ['wool', 'cotton', 'timber', 'iron', 'coal', 'copper', 'tin', 'sugarCane', 'tobacco', 'furs'];
  for (const good of TRADE_GOODS) assert.equal(prices[good], raw.includes(good) ? 100 : 250, good);
});

test('Ц2: все сделки хода по товару идут по одной цене, известной до хода', () => {
  const game = turn(rich(), dearer);
  assert.equal(coal(game), 104);
  const before = shelf(game).money;
  const orders = [deal(P, { coal: 2 }), deal(F, { coal: 2 }), deal(S, {}, { coal: 3 })];
  assert.deepEqual((events(game, orders, 'trade/deal') as Deal[]).map((d) => d.price), [104, 104]);
  assert.equal(shelf(turn(onTurn(game, 6), orders)).money, before - 2 * 104);
});

test('Ц3: спрос больше предложения — цена следующего хода выше, меньше — ниже, поровну — прежняя', () => {
  const bid = (n: number, m: number): Order[] => [deal(P, { coal: n }), deal(S, {}, { coal: m })];
  assert.deepEqual(priced(rich(), bid(3, 2)), { good: 'coal', from: 100, to: 104, demand: 3, supply: 2 });
  assert.equal(priced(rich(), bid(2, 3)).to, 96);
  assert.equal(priced(rich(), bid(2, 2)).to, 100);
  assert.equal(coal(turn(rich())), 100); // никто не торговал
  assert.deepEqual(events(rich(), [], 'trade/priced'), []);
});

test('Ц4: шаг всегда 4% стартовой цены: $4 у сырья, $10 у материалов и лошадей', () => {
  const want = trd(turn(turn(rich(), [deal(P, { wool: 1, cloth: 1, horses: 1 })]))).prices;
  assert.deepEqual([want.wool, want.cloth, want.horses], [108, 270, 270]); // два хода, шаг не растёт вместе с ценой
});

test('Ц5: цена не выходит за половину и удвоенную стартовую', () => {
  const after = (orders: Order[]): number => {
    let game = turn(rich(), orders);
    for (let i = 0; i < 30; i++) game = turn(game);
    return coal(game);
  };
  assert.equal(after(dearer), START_PRICE.coal * 2);
  assert.equal(after(cheaper), START_PRICE.coal / 2);
});

test('Ц6: спрос и предложение считаются до сделок, в пределах склада, трюмов и денег', () => {
  // Португалия просит 6, денег на 3; Франция просит 6, но после 4 тканей у неё осталось 2 трюма.
  const game = stocked(rich(), { [P]: { money: 350 }, [S]: { cloth: 4, coal: 6 } });
  const orders = [deal(P, { coal: 6 }), deal(F, { cloth: 4, coal: 6 }), deal(S, {}, { cloth: 4, coal: 6 })];
  const coalOf = (g: Game, o: Order[]) => (events(g, o, 'trade/priced') as Priced[]).find((e) => e.good === 'coal')!;
  assert.deepEqual(coalOf(game, orders), { good: 'coal', from: 100, to: 96, demand: 3 + 2, supply: 6 });
  // План прошлого хода на 6, на складе осталось 1: предложение 1.
  const later = stocked(turn(game, orders), { [S]: { cloth: 0, coal: 1 }, [P]: { money: 350 } });
  assert.equal(coalOf(later, []).supply, 1);
  // Заявка, на которую нет денег, цену не двигает.
  const poor = stocked(rich(), { [P]: { money: 0 } });
  assert.deepEqual(events(poor, [deal(P, { coal: 6 })], 'trade/priced'), []);
});
