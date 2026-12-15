// Приёмка этапа 4: карта, бот и партия на 100 ходов. Журнал текстом — npm run journal:bots
// («Свод правил — торговля», раздел 13, часть 4б).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRICE_LIMITS, RECIPES, START_PRICE, type TradeGood } from '../src/content/index.ts';
import { loadGame, resolveTurn, saveGame, validate, type Game, type Order } from '../src/index.ts';
import type { Deal } from '../src/modules/trade/api.ts';
import type { Shipment } from '../src/modules/transport/api.ts';
import { MINORS, WOOL_SELLER, bot } from './bot.ts';
import { patch, shelf, stocked, trd } from './helpers.ts';
import { TURNS, botGame, playBots } from './journal4.ts';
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

test('приёмка этапа 4: 100 ходов — сделки со всеми, голода нет, склады не меньше нуля, материалы не стоят на пределе Ц5', () => {
  const materials = [...new Set(Object.values(RECIPES).map((r) => r.output as TradeGood))];
  const atLimit: Partial<Record<TradeGood, number>> = {};
  let longest = 0;
  const { game, events } = playBots(botGame(), TURNS, (g) => {
    for (const power of SIX) assert.ok(Object.values(shelf(g, power)).every((n) => n >= 0), `${power}, ход ${g.state.turn}`);
    for (const good of materials) {
      const share = trd(g).prices[good] / START_PRICE[good];
      atLimit[good] = share === PRICE_LIMITS.min || share === PRICE_LIMITS.max ? (atLimit[good] ?? 0) + 1 : 0;
      longest = Math.max(longest, atLimit[good]!);
    }
  });
  const of = (type: string): any[] => events.filter((e) => e.type === type).map((e) => e.data);
  assert.equal(game.state.turn, botGame().state.turn + TURNS);
  assert.deepEqual(events.filter((e) => /Rejected|Dropped|refused/.test(e.type)), []);
  const power = (id: string): boolean => SIX.some((p) => p === id);
  const deals = of('trade/deal') as Deal[];
  assert.ok(deals.some((d) => !power(d.seller)) && deals.some((d) => !power(d.buyer)));
  assert.ok(deals.some((d) => power(d.seller) && power(d.buyer)));
  assert.equal(of('industry/fed').length, SIX.length * TURNS);
  assert.ok(of('industry/fed').every((d) => d.died === 0));
  assert.ok(longest <= 30, `на пределе ${longest} ходов подряд`);
});

test('приёмка этапа 4: повтор и партия через сохранение после каждого хода совпадают точь-в-точь', () => {
  const straight = playBots(botGame());
  const again = playBots(botGame());
  assert.equal(saveGame(again.game), saveGame(straight.game));
  assert.equal(again.text, straight.text);
  let game = botGame();
  const text: string[] = [];
  const events: unknown[] = [];
  for (let n = 1; n <= TURNS; n++) {
    const step = playBots(loadGame(saveGame(game)), 1);
    game = step.game;
    text.push(step.text);
    events.push(...step.events);
  }
  assert.equal(saveGame(game), saveGame(straight.game));
  assert.equal(text.join('\n'), straight.text);
  assert.deepEqual(events, straight.events);
});
