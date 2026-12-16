// Торговля, приказ и план: правила Т1–Т5 и Т8 свода, по одному тесту на правило.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS, TRADE_GOODS } from '../src/content/index.ts';
import { resolveTurn, validate, type Order } from '../src/index.ts';
import { deal, duo, solo, trd, turn } from './helpers.ts';

const P = 'portugal';
const refusal = (order: Order, game = solo()): string | null => {
  const verdict = validate(game, order);
  return verdict.ok ? null : verdict.reason;
};

test('Т1: торгуют сырьём и материалами; едой и деньгами — нет', () => {
  assert.deepEqual(GOODS.filter((g) => !(TRADE_GOODS as readonly string[]).includes(g)), ['grain', 'meat', 'fish', 'spices', 'silver', 'gold', 'gems', 'diamonds', 'money']);
  for (const good of TRADE_GOODS) assert.equal(refusal(deal(P, { [good]: 1 })), null, good);
  for (const good of ['grain', 'meat', 'fish', 'gold', 'money']) assert.equal(refusal(deal(P, { [good]: 1 })), `товаром ${good} не торгуют`);
});

test('Т2: порядок товаров всегда один', () => {
  assert.deepEqual(TRADE_GOODS, [
    'cloth', 'lumber', 'paper', 'bronze', 'castIron', 'steel', 'sugar', 'cigars', 'hats', 'wool',
    'cotton', 'timber', 'iron', 'coal', 'copper', 'tin', 'horses', 'sugarCane', 'tobacco', 'furs',
  ]);
});

test('Т3: план держится, пока его не сменят; новый заменяет целиком, пустой снимает', () => {
  let game = turn(duo(), [deal(P, { coal: 2 }, { paper: 1 })]);
  assert.deepEqual(trd(turn(game)).plans[P], { bids: { coal: 2 }, offers: { paper: 1 } });
  assert.deepEqual(trd(game).plans.spain, { bids: {}, offers: {} });
  game = turn(game, [{ power: P, order: 'trade', bids: { iron: 1 } }]);
  assert.deepEqual(trd(game).plans[P], { bids: { iron: 1 }, offers: {} });
  assert.deepEqual(trd(turn(game, [{ power: P, order: 'trade' }])).plans[P], { bids: {}, offers: {} });
});

test('Т4: заявок не больше чем на 3 товара, предложений — сколько угодно', () => {
  assert.equal(refusal(deal(P, { coal: 1, iron: 1, tin: 1 })), null);
  assert.equal(refusal(deal(P, { coal: 1, iron: 1, tin: 1, wool: 1 })), 'заявок больше 3');
  assert.equal(refusal(deal(P, {}, { lumber: 1, castIron: 1, paper: 1, cloth: 1 })), null);
});

test('Т8: один товар нельзя в одном плане и покупать, и продавать', () => {
  assert.equal(refusal(deal(P, { cloth: 1 }, { cloth: 1 })), 'cloth нельзя и покупать, и продавать');
});

test('раздел 8: отказы приказа trade', () => {
  assert.equal(refusal(deal(P, { ivory: 1 } as object)), 'нет товара ivory');
  for (const n of [0, -1, 1.5, '2', null]) assert.equal(refusal(deal(P, { coal: n } as object)), 'число для coal не целое или меньше 1');
  assert.equal(refusal({ power: P, order: 'trade', bids: 3 }), 'нужна таблица: товар → сколько');
  assert.equal(refusal(deal(P, {}, { cloth: 5 })), 'на складе нет столько cloth');
  assert.equal(refusal(deal(P, {}, { lumber: 7 })), 'lumber: 7, а трюмов всего 6');
  assert.equal(refusal(deal(P, { coal: 7 })), 'coal: 7, а трюмов всего 6');
});

test('раздел 8: отклонённый приказ план не меняет, из двух приказов действует первый', () => {
  const game = turn(solo(), [deal(P, { coal: 1 })]);
  assert.deepEqual(trd(turn(game, [deal(P, { coal: 99 })], false)).plans[P]!.bids, { coal: 1 });
  const result = resolveTurn(game, [deal(P, { iron: 1 }), deal(P, { tin: 1 })]);
  assert.deepEqual(trd(result.game).plans[P]!.bids, { iron: 1 });
  assert.equal(result.events.filter((e) => e.type === 'trade/orderDropped').length, 1);
});
