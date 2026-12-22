import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { seenOf } from '../src/draft.ts';
import { shelfOf } from '../src/economyNeeds.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { quickSale, salesIncome } from '../src/quickSale.ts';
import { tradePlanOf, withDeal } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');

test('Деньги: быстрая продажа — дорогие изделия первыми, не больше трюмов, сырьё и лошадей не трогает', () => {
  const party = start();
  const seen = seenOf(party);
  const sale = quickSale(seen, [], party.me);
  const { offers } = tradePlanOf(seen, sale.draft, party.me);
  const holds = holdsOf(seen.state.modules[NAVY] as NavyState, party.me);
  assert.ok(sale.gain > 0);
  assert.equal(Object.values(offers).reduce((s, n) => s + n, 0), holds);
  for (const good of ['wool', 'timber', 'iron', 'coal', 'horses']) assert.equal(offers[good as keyof typeof offers] ?? 0, 0);
  assert.equal(sale.total, sale.gain);
});

test('Деньги: прежняя продажа остаётся, трюмы полны — добавить нечего', () => {
  const party = start();
  const seen = seenOf(party);
  const one = withDeal(seen, [], party.me, 'paper', -2);
  const sale = quickSale(seen, one, party.me);
  assert.equal(tradePlanOf(seen, sale.draft, party.me).offers.paper! >= 2, true);
  const again = quickSale(seen, sale.draft, party.me);
  assert.equal(again.gain, 0);
  assert.equal(again.total, sale.total);
});

test('Деньги: движок принимает быструю продажу, казна растёт', () => {
  const party = start();
  const sale = quickSale(seenOf(party), [], party.me);
  const money = (p: Party): number => (p.game.state.modules as Record<string, Record<string, { money: number }>>).stock![p.me]!.money;
  const next = endTurn({ ...party, draft: sale.draft });
  assert.ok(next.events.some((e) => e.type === 'trade/deal'));
  assert.ok(money(next) > money(endTurn(party)));
});

test('Деньги: выручка плана — только за то, что есть на складе', () => {
  const party = start();
  const paper = (n: number): Party['draft'] => [{ power: party.me, order: 'trade', bids: {}, offers: { paper: n } }];
  const seen = seenOf(party);
  const have = shelfOf(seen, party.me).paper;
  assert.ok(have > 0);
  assert.equal(salesIncome(seen, paper(99), party.me), salesIncome(seen, paper(have), party.me));
  assert.ok(salesIncome(seen, paper(have - 1), party.me) < salesIncome(seen, paper(have), party.me));
});
