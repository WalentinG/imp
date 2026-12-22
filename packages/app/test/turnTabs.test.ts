import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { cellInfo } from '../src/cellInfo.ts';
import { seenOf } from '../src/draft.ts';
import { lostCount, plannedFreight, shippedFreight } from '../src/freight.ts';
import { forecast } from '../src/haul.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { report } from '../src/turnReport.ts';
import { turnPlan } from '../src/turnPlan.ts';
import { PARTS, eventPart, orderPart } from '../src/turnParts.ts';
import { findWorld } from './world.ts';

const start = (): Party => begin(findWorld(1), 'england');
const count = (b: Readonly<Record<string, number | undefined>>): number => Object.values(b).reduce<number>((s, n) => s + (n ?? 0), 0);

test('Вкладки: одни на оба экрана, «Сводка» первой', () => {
  assert.deepEqual(PARTS.map((p) => p.title), ['Сводка', 'Богатство', 'Производство', 'Работы на карте', 'Рынок', 'Наука', 'Войска и флот', 'Страны', 'Перевозка']);
  assert.equal(orderPart({ power: 'england', order: 'improve', unit: 'u1', x: 1, y: 1 }), 'works');
  assert.equal(orderPart({ power: 'england', order: 'enlist', kind: 'levies', count: 1 }), 'forces');
  assert.equal(orderPart({ power: 'england', order: 'hire', kind: 'engineer' }), 'production');
  assert.equal(eventPart('transport/riches'), 'riches');
  assert.equal(eventPart('navy/caught'), 'haul');
  assert.equal(eventPart('civilians/roadBuilt'), 'works');
  assert.equal(eventPart('industry/cut'), 'production');
});

test('Конец хода: полк — во «Войсках и флоте», у плана есть перевозка', () => {
  const p = start();
  const plan = turnPlan({ ...p, draft: [{ power: p.me, order: 'enlist', kind: 'levies', count: 1 }] });
  assert.deepEqual(plan.parts.map((part) => part.id), ['forces']);
  assert.ok(plan.freight.holds >= plan.freight.used);
  assert.ok(plan.freight.ports.every((port) => !/\d/.test(port.name)), 'порт назван областью, без номеров и координат');
});

test('Перевозка до хода: пропадающее разложено по причинам без остатка, порты — как у движка', () => {
  const p = start();
  const seen = seenOf(p);
  const load = forecast(seen, p.me);
  const f = plannedFreight(seen, p.me);
  assert.equal(lostCount(f), count(load.shipment.lost));
  assert.equal(f.ports.reduce((s, port) => s + count(port.goods), 0), count(load.shipment.byWater));
  assert.ok(f.lost.every((l) => ['road', 'level', 'holds'].includes(l.why)));
});

test('Итог хода: у каждой строки вкладка; груз по портам — из transport/booked; перехват — плохая строка «Перевозки»', () => {
  const p = start();
  const after = endTurn(p);
  const r = report(after);
  assert.ok(r.lines.every((line) => line.part), 'каждая строка знает свою вкладку');
  const seen = seenOf(p);
  const capital = capitalOf(seen.state.modules.politics as PoliticsState, p.me)!;
  const cell = seen.board.cells[capital]!;
  const events = [
    { type: 'transport/booked', data: { power: p.me, holds: 3, shipment: { power: p.me, byLand: {}, byWater: { grain: 3 }, lost: {}, holdsUsed: 3 }, ports: [{ port: capital, goods: { grain: 3 } }] } },
    { type: 'transport/shipped', data: { power: p.me, byLand: { coal: 1 }, byWater: { grain: 1 }, lost: { timber: 2 }, holdsUsed: 3 } },
    { type: 'navy/caught', data: { hunter: 'france', power: p.me, port: capital, kind: 'transport', goods: { grain: 2 }, prize: {} } },
  ];
  const f = shippedFreight(seen, p.me, events)!;
  assert.deepEqual(f.ports.map((port) => [port.cell, port.goods]), [[{ x: cell.x, y: cell.y }, { grain: 3 }]]);
  assert.deepEqual(f.lost.map((l) => [l.why, l.by ?? null]), [['caught', 'Франция'], ['other', null]]);
  const caught = report({ ...p, events }).lines.find((line) => line.text.startsWith('Груз перехвачен'))!;
  assert.equal(caught.part, 'haul');
  assert.equal(caught.bad, true);
});

test('Карточка клетки: без координат; свой порт говорит, что отгрузит', () => {
  const p = start();
  const seen = seenOf(p);
  for (const cell of seen.board.cells.slice(0, 400)) assert.ok(!cellInfo(p.game, seen, p.me, cell.x, cell.y).lines.some((l) => /\(\d+, \d+\)/.test(l)));
  const port = forecast(seen, p.me).ports[0];
  if (port) {
    const { x, y } = seen.board.cells[port.port]!;
    assert.ok(cellInfo(p.game, seen, p.me, x, y).lines.some((l) => l.startsWith('отгрузит в этот ход:')));
  }
});

test('Отказ без кодов: наука названа по-русски', async () => {
  const { plain } = await import('../src/orderWords.ts');
  assert.equal(plain('на landEnclosure больше пятой части цены за ход'), 'на Огораживание больше пятой части цены за ход');
});
