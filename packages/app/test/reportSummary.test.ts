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

test('Итог хода: бой и найденная руда — события эпохи, пустая разведка — нет', () => {
  const p = start();
  const battle = { province: 1, attacker: 'france', defender: 'england', won: false, rounds: 2, losses: [], fort: { from: 0, to: 0 } };
  const lines = report({ ...p, events: [
    { type: 'army/battle', data: battle },
    { type: 'civilians/surveyed', data: { power: p.me, cell: 0, found: 'iron' } },
    { type: 'civilians/surveyed', data: { power: p.me, cell: 1, found: null } },
  ] }).lines;
  assert.deepEqual(lines.map((l) => !!l.epoch), [true, true, false]);
});
