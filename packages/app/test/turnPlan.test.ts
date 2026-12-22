import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenOf } from '../src/draft.ts';
import { withMade } from '../src/economyLimits.ts';
import { begin, endTurn } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { moneyOf, total } from '../src/turnMoney.ts';
import { turnPlan } from '../src/turnPlan.ts';
import { trade, withLot } from '../src/tradeOrders.ts';
import { findWorld } from './world.ts';

const start = () => begin(findWorld(1), 'england');

test('Конец хода: разделы приказов с ценой, траты по статьям и что останется в казне', () => {
  const p = start();
  const seen = seenOf(p);
  let draft = withMade(seen, p.draft, p.me, 'castIron', 1);
  draft = withLot(seen, draft, p.me, 'offers', 'paper', 2);
  draft = [...draft, { power: p.me, order: 'hire', kind: 'engineer' }];
  const plan = turnPlan({ ...p, draft });
  assert.deepEqual(plan.parts.map((part) => part.title), ['Производство', 'Рынок'], 'найм рабочих и отрядов — в «Производстве»');
  const price = (trade(seen).prices as Record<string, number>).paper!;
  assert.equal(plan.now, 2500);
  assert.equal(total(plan.got), 2 * price);
  assert.equal(plan.after, plan.now - total(plan.spent) + 2 * price);
  assert.ok(plan.spent.some((c) => c.key === 'civilians' && c.n > 0), 'отряд стоит денег');
  assert.equal(plan.goods.iron, 2);
  assert.equal(plan.made.castIron, 1);
  assert.equal(plan.about, true, 'с рынком сумма прикидочная');
});

test('Конец хода: без приказов разделов нет и трат нет', () => {
  const plan = turnPlan(start());
  assert.deepEqual(plan.parts, []);
  assert.deepEqual(plan.spent, []);
  assert.equal(plan.after, plan.now);
});

test('Итог хода: деньги по статьям — рынок по сделкам, прочее по списанию склада; казна после хода', () => {
  const p = start();
  const draft = [{ power: p.me, order: 'hire', kind: 'engineer' }];
  const next = endTurn({ ...p, draft });
  const { money } = report(next);
  assert.ok(money.spent.find((c) => c.key === 'civilians')!.n > 0);
  assert.equal(money.now, (next.game.state.modules.stock as Record<string, { money: number }>)[p.me]!.money);
  const own = moneyOf([
    { type: 'stock/spent', data: { id: 'technology:england:x', power: 'england', cost: { money: 40 } } },
    { type: 'stock/spent', data: { id: 'trade:england', power: 'england', cost: { money: 900 } } },
    { type: 'trade/deal', data: { good: 'wool', seller: 'france', buyer: 'england', count: 2, price: 100 } },
    { type: 'trade/deal', data: { good: 'paper', seller: 'england', buyer: 'spain', count: 3, price: 250 } },
    { type: 'stock/spent', data: { id: 'technology:france:x', power: 'france', cost: { money: 99 } } },
  ], 'england');
  assert.deepEqual(own.spent.map((c) => [c.key, c.n]), [['trade', 200], ['technology', 40]]);
  assert.deepEqual(own.got.map((c) => [c.key, c.n]), [['sales', 750]]);
});
