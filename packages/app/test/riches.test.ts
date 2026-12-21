// Раздел «Богатство»: что приедет и что приехало, сколько денег (Й34); строка «Богатства» казны — та же сумма.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RICHES } from '@imp/rules/content';
import { civilians } from '../src/cellInfo.ts';
import { endTurn, type Party } from '../src/party.ts';
import { richesOf } from '../src/riches.ts';
import { report } from '../src/turnReport.ts';
import { turnPlan } from '../src/turnPlan.ts';
import { ME, start } from './newWorld.ts';

/** Португалия купила у инков две клетки серебра и клетку пряностей; Новый Свет ей открыт, серебро разведано. */
function owner(): Party {
  const p = start();
  const land = civilians(p.game);
  const lots = { 611: ME, 751: ME, 752: ME };
  const seen = { ...land.seen, [ME]: p.game.board.cells.map((c) => c.id) };
  const surveys = { ...land.surveys, [ME]: { ...land.surveys[ME], 611: 'silver', 752: 'silver' } };
  return { ...p, game: { ...p.game, state: { ...p.game.state, modules: { ...p.game.state.modules, civilians: { ...land, lots, seen, surveys } } } } };
}

test('Й34: богатство — строка на товар, дорогие первыми, деньги по своей цене; нет богатств — раздела нет', () => {
  assert.equal(richesOf({ grain: 3 }), null);
  const r = richesOf({ spices: 2, gold: 1, grain: 5 }, { gold: 1 })!;
  assert.deepEqual(r.rows.map((row) => [row.good, row.n, row.money, row.lost]), [['gold', 1, RICHES.gold, 1], ['spices', 2, 2 * RICHES.spices, 0]]);
  assert.deepEqual([r.money, r.lostMoney], [RICHES.gold + 2 * RICHES.spices, RICHES.gold]);
});

test('Й34: лист «Конец хода» ждёт богатства купленной земли, их деньги — в казне статьёй «Богатства»', () => {
  const plan = turnPlan(owner());
  assert.ok(plan.riches && plan.riches.money > 0);
  assert.deepEqual(plan.riches.rows.map((r) => r.good), ['silver', 'spices']);
  assert.equal(plan.got.find((c) => c.key === 'riches')?.n, plan.riches.money);
  assert.equal(turnPlan(start()).riches, null);
});

test('Й34: итог хода — что приехало и сколько дало, ровно как событие; строки словами нет', () => {
  const party = endTurn(owner());
  const r = report(party);
  const event = party.events.find((e) => e.type === 'transport/riches' && (e.data as { power: string }).power === ME)!.data as { goods: Record<string, number>; money: number };
  assert.ok(r.riches);
  assert.deepEqual(Object.fromEntries(r.riches.rows.map((row) => [row.good, row.n])), event.goods);
  assert.equal(r.riches.money, event.money);
  assert.equal(r.money.got.find((c) => c.key === 'riches')?.n, event.money);
  assert.ok(r.lines.every((line) => !/Богатства/.test(line.text)));
});
