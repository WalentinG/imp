// Прибыль с купленной земли: правила Й31, Й35 и Й51 свода «Новый Свет», по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTurn, type Game } from '../src/index.ts';
import { profitOf } from '../src/modules/trade/profit.ts';
import { at, built, civ, cred, deal, patch, shelf } from './helpers.ts';
import { dip, foe, said, ties } from './lands.ts';
import { charted, tribes } from './tribes.ts';

const modules = { stock: { start: { grain: 100, money: 5000 } }, trade: { minors: [{ id: 'aztec' }] } };
/** Пример раздела 6: ацтеки выставляют 3 тростника, из них 2 — с клетки Португалии, к которой от порта ведут рельсы. */
function plantation(relation = 40): Game {
  const game = built(charted(tribes(modules)), { roads: [[4, 4, 3, 4]], rails: [[4, 4, 3, 4]] });
  const bought = at(game, 2, 4);
  const field = patch(game, 'civilians', { ...civ(game), levels: { [bought]: 2, [at(game, 1, 2)]: 1 }, lots: { [bought]: 'portugal' } });
  return ties(field, { relations: { portugal: { ...dip(game).relations.portugal, aztec: relation } } });
}
const profit = (game: Game, orders: Parameters<typeof resolveTurn>[1]) => said(resolveTurn(game, orders).events, 'trade/profit');

test('Й31: пример прибыли: выставлено 3, из них 2 ваших, продано 2 — прибыль с одной единицы, при отношениях 40 это $70', () => {
  const game = plantation();
  const sold = said(resolveTurn(game, [deal('spain', { sugarCane: 2 })]).events, 'trade/deal');
  assert.deepEqual(sold, [{ seller: 'aztec', buyer: 'spain', good: 'sugarCane', count: 2, price: 100 }]);
  assert.deepEqual(profit(game, [deal('spain', { sugarCane: 2 })]), [{ power: 'portugal', country: 'aztec', money: 70 }]);
  // Купила сама держава — то же; продано всё — обе единицы; одна из трёх — вниз до нуля.
  assert.deepEqual(profit(game, [deal('portugal', { sugarCane: 2 })]), [{ power: 'portugal', country: 'aztec', money: 70 }]);
  assert.equal(profit(game, [deal('spain', { sugarCane: 3 })])[0].money, 140);
  assert.deepEqual([profit(game, [deal('spain', { sugarCane: 1 })]), profit(game, [])], [[], []]);
  // Доля: от половины до всей выручки.
  assert.deepEqual([0, 1, 40, 100, 250].map((relation) => profitOf(1, 100, relation)), [50, 50, 70, 100, 100]);
});

test('Й51: идёт война со страной, с хода объявления, — прибыли нет, покупка держится; после мира прибыль снова идёт', () => {
  // Клетка леса — у города Альбы.
  const base = charted(tribes({ ...modules, trade: { minors: [{ id: 'alba' }] } }));
  const wood = at(base, 14, 8);
  const game = patch(base, 'civilians', { ...civ(base), lots: { [wood]: 'portugal' }, levels: { [wood]: 2 } });
  const buying = deal('spain', { timber: 2 });
  assert.equal(profit(game, [buying]).length, 1);
  const war = resolveTurn(game, [foe('alba'), buying]);
  assert.equal(said(war.events, 'trade/deal')[0].seller, 'alba');
  assert.deepEqual([said(war.events, 'trade/profit'), profit(war.game, [buying])], [[], []]);
  assert.equal(civ(war.game).lots[wood], 'portugal');
  const peace = resolveTurn(war.game, [foe('alba', 'peace')]).game;
  assert.equal(profit(peace, [buying]).length, 1);
});
test('Й35: прибыль приходит в delivery и идёт в доход для предела долга', () => {
  const [with70, without] = [plantation(), patch(plantation(), 'civilians', { ...civ(plantation()), lots: {} })].map((g) => resolveTurn(g, [deal('spain', { sugarCane: 2 })]));
  assert.equal(shelf(with70!.game).money - shelf(without!.game).money, 70);
  assert.deepEqual(said(with70!.events, 'stock/received').filter((d) => d.goods.money), [{ power: 'portugal', goods: { money: 70 } }]);
  assert.deepEqual([cred(with70!.game).incomes.at(-1), cred(without!.game).incomes.at(-1)], [70, 0]);
  assert.equal(shelf(with70!.game).limit, 14); // Д7: средний доход за пять ходов
  const order = with70!.events.map((e) => e.type);
  assert.ok(order.indexOf('trade/profit') < order.indexOf('stock/received'));
});
