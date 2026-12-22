import assert from 'node:assert/strict';
import { test } from 'node:test';
import { START_PRICE } from '@imp/rules/content';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { TRADE } from '@imp/rules/modules/trade';
import { seenOf } from '../src/draft.ts';
import { leftOf } from '../src/economyLimits.ts';
import { withCount } from '../src/economyOrders.ts';
import { dear, lacking } from '../src/marketHints.ts';
import { refusal } from '../src/marketLimits.ts';
import { begin } from '../src/party.ts';
import { trade, withDeal } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const start = () => {
  const party = begin(findWorld(1), 'england');
  return { me: party.me, seen: seenOf(party) };
};
/** Та же партия с другим складом или ценами. */
const withModule = (seen: ReturnType<typeof seenOf>, name: string, value: unknown): typeof seen => ({ ...seen, state: { ...seen.state, modules: { ...seen.state.modules, [name]: value } } });
const withStock = (seen: ReturnType<typeof seenOf>, me: string, goods: object): typeof seen => {
  const stock = seen.state.modules[STOCK] as StockState;
  return withModule(seen, STOCK, { ...stock, [me]: { ...stock[me]!, ...goods } });
};

test('Рынок, «Мало»: чего нет на одно дело; куплено довольно — подсказка уходит, закрытого наукой нет', () => {
  const { seen: game, me } = start();
  const seen = withStock(game, me, { timber: 0 });
  const timber = (draft: Parameters<typeof lacking>[1]) => lacking(seen, draft, me).find((row) => row.good === 'timber');
  const now = timber([]);
  assert.ok(now && now.have < now.need);
  assert.equal(timber(withDeal(seen, [], me, 'timber', now.need - now.have)), undefined);
  assert.equal(lacking(seen, [], me).some((row) => row.good === 'coal'), false, 'уголь не купить до науки');
  const rich = withStock(game, me, Object.fromEntries(Object.keys(START_PRICE).map((good) => [good, 99])));
  assert.deepEqual(lacking(rich, [], me), []);
});

test('Рынок, «Дорого»: только свободное и только выше обычной цены, самое дорогое первым', () => {
  const { seen: game, me } = start();
  const rich = withStock(game, me, Object.fromEntries(Object.keys(START_PRICE).map((good) => [good, 99])));
  assert.deepEqual(dear(rich, [], me), [], 'цены обычные');
  const seen = withModule(rich, TRADE, { ...trade(rich), prices: { ...START_PRICE, paper: 300, wool: 180, cloth: 200 } });
  assert.deepEqual(dear(seen, [], me).map((row) => row.good), ['wool', 'paper']);
  const none = withStock(seen, me, { paper: 0 });
  assert.deepEqual(dear(none, [], me).map((row) => row.good), ['wool']);
});

test('Рынок: продажа не берёт со склада то, что уже нужно приказам хода, и покупка — занятые деньги', () => {
  const { seen: game, me } = start();
  const seen = withStock(game, me, { timber: 5 });
  const busy = withCount(seen, [], me, { order: 'produce', of: 'lumber' }, 2);
  const left = leftOf(seen, busy, me, 'timber');
  assert.equal(left, 1);
  assert.equal(refusal(seen, busy, me, 'timber', -left), '');
  assert.equal(refusal(seen, busy, me, 'timber', -left - 1), 'остальное нужно самим');
  assert.equal(refusal(seen, withDeal(seen, busy, me, 'timber', -5), me, 'timber', -4), '', 'убавить можно всегда');
  const poor = withStock(game, me, { money: START_PRICE.iron, limit: 0 });
  assert.equal(refusal(poor, [], me, 'iron', 1), '');
  assert.equal(refusal(poor, [], me, 'iron', 2), 'не хватит денег');
});
