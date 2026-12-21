import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld, type Party } from '../src/party.ts';
import { quickSale } from '../src/quickSale.ts';
import { tradePlanOf, withDeal } from '../src/tradeOrders.ts';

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
