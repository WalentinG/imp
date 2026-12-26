import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellAt } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { civilians } from '../src/cellInfo.ts';
import { check, seenOf } from '../src/draft.ts';
import { sailReach } from '../src/forceOrders.ts';
import { begin, endTurn, politics, type Party } from '../src/party.ts';
import { troopAnswer, troopHints, unitAnswer, unitHints, type Troops } from '../src/tapActions.ts';
import { findWorld } from './world.ts';

const party = begin(findWorld(1), 'england');
const { me } = party;
const unitOf = (on: Party, kind: string) => civilians(seenOf(on)).units.find((u) => u.power === me && u.kind === kind)!;
const fleet = (on: Party): Troops => ({ key: 'ships', list: (seenOf(on).state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me) });

test('Касание подсвеченной клетки: один приказ, и движок его примет; своя клетка — с вопросом, а строитель строит сразу везде', () => {
  const seen = seenOf(party);
  for (const kind of ['builder', 'engineer', 'explorer']) {
    const unit = unitOf(party, kind);
    const hints = unitHints(seen, unit);
    assert.ok(hints.length);
    for (const { x, y } of hints) {
      const answer = unitAnswer(seen, unit, x, y)!;
      assert.ok(answer.acts.length && answer.acts.every(({ order }) => check(seen, order).ok));
      assert.equal(answer.acts.length === 1 && !answer.ask, kind === 'builder' || cellAt(seen.board, x, y)!.id !== unit.cell, `${kind} ${x},${y}`);
    }
  }
});

test('Строитель на своей клетке с работой строит сразу, без окна', () => {
  const seen = seenOf(party);
  const unit = unitOf(party, 'builder');
  const { x, y } = unitHints(seen, unit).find((h) => cellAt(seen.board, h.x, h.y)!.id !== unit.cell)!;
  const answer = unitAnswer(seen, { ...unit, cell: cellAt(seen.board, x, y)!.id }, x, y)!;
  assert.equal(answer.acts.length, 1);
  assert.ok(!answer.ask);
});

test('Касание инженером: соседняя клетка — дорога, дальняя своя — переход, море молчит', () => {
  const seen = seenOf(party);
  const unit = unitOf(party, 'engineer');
  const near = new Set(seen.board.cells[unit.cell]!.neighbors);
  const said = seen.board.cells.filter((c) => c.terrain && !c.terrain.water && c.id !== unit.cell).map((c) => [near.has(c.id), unitAnswer(seen, unit, c.x, c.y)?.acts[0]?.order.order] as const);
  assert.ok(said.some(([next, order]) => next && order === 'road'));
  assert.ok(said.some(([next, order]) => !next && order === 'move') && said.every(([next, order]) => next || order !== 'road'));
  const sea = seen.board.cells.find((c) => c.terrain?.water)!;
  assert.equal(unitAnswer(seen, unit, sea.x, sea.y), null);
});

test('Касание кораблями: зона моря — плыть; в море своя зона — дозор или стоянка, столица — домой', () => {
  const seen = seenOf(party);
  const home = seen.board.cells[capitalOf(politics(party.game), me)!]!;
  const ships = fleet(party);
  const to = sailReach(seen, me, ships.key === 'ships' ? ships.list : []).open[0]!;
  const sail = troopAnswer(seen, me, ships, [], to.x, to.y)!;
  assert.deepEqual(sail.acts.map((a) => a.order.order), ['sail']);
  assert.equal(troopAnswer(seen, me, ships, [], home.x, home.y), null);

  const out = endTurn({ ...party, draft: [sail.acts[0]!.order] });
  const there = seenOf(out);
  const self = troopAnswer(there, me, fleet(out), [], to.x, to.y)!;
  assert.deepEqual([self.ask, ...self.acts.map((a) => a.order.kind)], [true, 'patrol', 'anchor']);
  assert.ok(troopAnswer(there, me, fleet(out), [], home.x, home.y)!.acts.some((a) => a.order.to === 'home'));
  const { signs, areas } = troopHints(there, me, fleet(out), to);
  assert.ok(signs.some((s) => s.sign === 'home') && signs.some((s) => s.sign === 'anchor' && s.x === to.x && s.y === to.y));
  assert.ok(areas.length > 1 && areas.every((cells) => cells.length));
  // Своя зона светится, как и прочие: её касание — дозор или стоянка.
  assert.ok(areas.some((cells) => cells.some((c) => c.x === to.x && c.y === to.y)));
});

test('Касание полками: своя другая область — поход, где сами стоят — ничего', () => {
  const { state, board } = party.game;
  const province = board.cells[capitalOf(politics(party.game), me)!]!.province;
  const mine: Regiment[] = [{ id: 'england-musketeers-1', owner: me, kind: 'musketeers', province, losses: 0, points: 0 }];
  const armed = { ...party, game: { ...party.game, state: { ...state, modules: { ...state.modules, army: { regiments: [...(state.modules[ARMY] as ArmyState).regiments, ...mine] } } } } } as Party;
  const seen = seenOf(armed);
  const troops: Troops = { key: 'regiments', list: mine };
  const { areas } = troopHints(seen, me, troops, { x: 0, y: 0 });
  assert.ok(areas.length);
  for (const cells of areas) for (const { x, y } of cells) assert.deepEqual(troopAnswer(seen, me, troops, [], x, y)!.acts.map((a) => a.order.order), ['march']);
  const here = board.cells.find((c) => c.province === province && !c.terrain?.water)!;
  assert.equal(troopAnswer(seen, me, troops, [], here.x, here.y), null);
});

test('Г21: дальний берег под порт — якорь на карте; касание ведёт инженера туда, и там движок примет порт', () => {
  const seen = seenOf(party);
  const unit = unitOf(party, 'engineer');
  const shores = unitHints(seen, unit).filter((h) => h.sign === 'port' && cellAt(seen.board, h.x, h.y)!.id !== unit.cell);
  assert.ok(shores.length);
  for (const { x, y } of shores) {
    const [go] = unitAnswer(seen, unit, x, y)!.acts;
    assert.equal(go!.order.order, 'move');
    assert.equal(go!.sign, 'port');
  }
  const capital = seen.board.cells[capitalOf(politics(seen), me)!]!;
  assert.ok(!shores.some((h) => h.x === capital.x && h.y === capital.y), 'у столицы порт уже есть');
});

test('Г11, Г20: стройка берёт товар сразу — склад черновика меньше, а работе, на которую не осталось, курсор перечёркнут и касание говорит, чего нет', async () => {
  const { STOCK } = await import('@imp/rules/modules/stock');
  const { spending } = await import('../src/economyNeeds.ts');
  const { aimOf } = await import('../src/tapActions.ts');
  const base = seenOf(party);
  const stock = base.state.modules[STOCK] as Record<string, Record<string, number>>;
  const shelf = { ...stock[me]!, lumber: 1, castIron: 1 };
  const seen = { ...base, state: { ...base.state, modules: { ...base.state.modules, [STOCK]: { ...stock, [me]: shelf } } } } as typeof base;
  const engineer = unitOf(party, 'engineer');
  const builder = unitOf(party, 'builder');
  const road = unitHints(seen, engineer).find((h) => h.sign === 'road')!;
  const draft = [unitAnswer(seen, engineer, road.x, road.y)!.acts[0]!.order];
  assert.equal(spending(seen, draft, me).lumber, 1);
  const lift = unitHints(seen, builder).find((h) => cellAt(seen.board, h.x, h.y)!.id !== builder.cell)!;
  assert.ok(unitAnswer(seen, builder, lift.x, lift.y, [])!.acts.length);
  const answer = unitAnswer(seen, builder, lift.x, lift.y, draft)!;
  assert.equal(answer.acts.length, 0);
  assert.match(answer.why!, /не хватает/);
  assert.ok(aimOf(answer)[0]!.startsWith('no:'));
});

test('Г2, Г20а: по готовой дороге инженер просто идёт на соседнюю клетку, даже если там стоит свой отряд', () => {
  const { state } = party.game;
  const land = civilians(party.game);
  const engineer = unitOf(party, 'engineer');
  const road = unitHints(seenOf(party), engineer).find((h) => h.sign === 'road')!;
  const to = cellAt(party.game.board, road.x, road.y)!.id;
  const roads = [...land.roads, [Math.min(engineer.cell, to), Math.max(engineer.cell, to)] as [number, number]];
  const units = land.units.map((u) => (u.power === me && u.kind === 'builder' ? { ...u, cell: to } : u));
  const seen = seenOf({ ...party, game: { ...party.game, state: { ...state, modules: { ...state.modules, civilians: { ...land, roads, units } } } } });
  const answer = unitAnswer(seen, engineer, road.x, road.y)!;
  assert.deepEqual([answer.acts.map((a) => a.order.order), !!answer.ask], [['move'], false]);
  assert.deepEqual(unitHints(seen, engineer).find((h) => h.x === road.x && h.y === road.y), { x: road.x, y: road.y, sign: 'move', far: true });
});
