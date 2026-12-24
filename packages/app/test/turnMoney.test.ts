import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, byCountry } from '@imp/bots';
import { seenBy } from '@imp/rules';
import type { TechId } from '@imp/rules/content';
import { seenOf } from '../src/draft.ts';
import { shelfOf } from '../src/economyNeeds.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { purseOf } from '../src/purse.ts';
import { openTechs, startOf, withResearch } from '../src/researchOrders.ts';
import { moneyOf, total } from '../src/turnMoney.ts';
import { report } from '../src/turnReport.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const botOrders = (p: Party) => bot(seenBy(p.game, p.me), p.me, byCountry(p.game.state.settings.powers)[p.me]);
/** План наук с первой открытой наукой. */
function studying(p: Party): { party: Party; tech: TechId } {
  const seen = seenOf(p);
  const tech = openTechs(seen, p.draft, p.me)[0]!;
  const money = (startOf(seen, p.draft, p.me, tech) as { money: number }).money;
  return { party: { ...p, draft: withResearch(seen, p.draft, p.me, tech, money) }, tech };
}

test('Казна наверху — без запланированного; итог хода говорит, из чего разница с казной', () => {
  const { party } = studying(start());
  const next = endTurn(party);
  const { money } = report(next);
  const purse = purseOf(seenOf(next), next.draft, next.me);
  assert.deepEqual(money.map, purse);
  assert.equal(money.now - purse.money, purse.held.reduce((s, h) => s + h.n, 0), 'разница — ровно планы, что держатся');
  assert.ok(purse.held.some((h) => h.key === 'science'), 'план науки держится и вычтен сразу (У3)');
});

test('Итог хода: казна до хода по событиям — стало, плюс траты, минус приход', () => {
  let p = start();
  for (let i = 0; i < 3; i++) {
    const was = shelfOf(seenOf(p), p.me).money;
    p = endTurn(p, botOrders(p));
    assert.equal(report(p).money.before, was, `ход ${i + 1}`);
  }
});

test('Деньги хода: распродажа за долг (Д15) и перехваченные богатства (Й34) — тоже статьи', () => {
  const { got } = moneyOf([
    { type: 'credit/sold', data: { power: 'england', goods: { wool: 2 }, sum: 120 } },
    { type: 'navy/caught', data: { hunter: 'england', power: 'spain', kind: 'riches', port: 3, goods: { gold: 1 }, prize: { gold: 1 } } },
  ], 'england');
  assert.deepEqual(got.map((c) => [c.key, c.n]), [['plunder', 200], ['selloff', 120]]);
  assert.equal(total(got), 320);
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
