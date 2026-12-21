import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld } from '../src/party.ts';
import { cellAt } from '@imp/rules/board';
import { arrived, roadAims, roadless, workerFor } from '../src/supply.ts';
import { FAR, unitAnswer, unitHints } from '../src/tapActions.ts';
import { waiting } from '../src/unitOrders.ts';

const party = begin(findWorld(1), 'england');
const seen = seenOf(party);
const land = seen.state.modules[CIVILIANS] as CiviliansState;
const builder = land.units.find((u) => u.power === 'england' && u.kind === 'builder') as Unit;
const engineer = land.units.find((u) => u.power === 'england' && u.kind === 'engineer') as Unit;
const capital = capitalOf(seen.state.modules[POLITICS] as PoliticsState, 'england')!;

test('П5: клетки у столицы связаны, дальний лес острова без дороги', () => {
  const far = roadless(seen, 'england');
  for (const id of seen.board.cells[capital]!.neighbors) assert.equal(far.has(id), false);
  assert.ok([...far].some((id) => seen.board.cells[id]!.terrain?.resource === 'timber'));
});

test('П5, Г11: следующий шаг к товару — строитель у связанной клетки, инженер у дальней, исследователь у руды', () => {
  assert.equal(workerFor(seen, 'england', 'grain'), 'builder');
  assert.equal(workerFor(seen, 'england', 'timber'), 'engineer');
  assert.equal(workerFor(seen, 'england', 'iron'), 'explorer');
  assert.equal(workerFor(seen, 'england', 'cotton'), null);
});

test('П5: у строителя клетка без дороги бледная, касание сперва говорит, что товар не доедет', () => {
  const far = unitHints(seen, builder).find((h) => h.far)!;
  assert.ok(far);
  const answer = unitAnswer(seen, builder, far.x, far.y)!;
  assert.equal(answer.ask, true);
  assert.equal(answer.why, FAR);
  assert.equal(answer.acts[0]!.order.order, 'improve');
});

test('П5–П7: привезённое за ход — суша и трюмы вместе', () => {
  const next = endTurn(party, []);
  const came = arrived(next.events, 'england');
  assert.ok((came.grain ?? 0) > 0 && (came.fish ?? 0) > 0);
  assert.deepEqual(arrived([{ type: 'transport/shipped', data: { power: 'england', byLand: { grain: 2 }, byWater: { grain: 1, wool: 3 } } }], 'england'), { grain: 3, wool: 3 });
});

test('П5, Г20: дорога инженера — со значком товара, который она свяжет; лучшая связывает и лес, и шерсть', () => {
  const roads = unitHints(seen, engineer).filter((h) => h.sign === 'road');
  assert.ok(roads.length > 1 && roads.every((h) => h.goods?.length && !h.far));
  const best = roads.find((h) => h.goods!.length === 2)!;
  assert.deepEqual([...best.goods!].sort(), ['timber', 'wool']);
});

test('П5, Г20: лес и шерсть уже возят — значок у дороги к новому товару, прочие дороги бледные', () => {
  const best = unitHints(seen, engineer).find((h) => h.goods?.length === 2)!;
  const order = unitAnswer(seen, engineer, best.x, best.y)!.acts[0]!.order;
  const next = endTurn(party, [order]);
  const now = seenOf(next);
  const unit = waiting(now, [], 'england').find((u) => u.kind === 'engineer')!;
  const roads = unitHints(now, unit).filter((h) => h.sign === 'road');
  assert.ok(roads.some((h) => h.far));
  assert.ok(roads.every((h) => h.far || (h.goods!.length && !h.goods!.some((g) => g === 'timber' || g === 'wool'))));
});

test('П5, Г20: сразу ничего не свяжет — значок товара только у шага, что ведёт к нему короче', () => {
  const from = cellAt(seen.board, 105, 19)!;
  const tos = from.neighbors.filter((id) => !seen.board.cells[id]!.terrain?.water);
  const aims = roadAims(seen, 'england', from.id, tos);
  assert.ok(tos.length > 1);
  assert.deepEqual([...aims], [[cellAt(seen.board, 106, 19)!.id, ['timber']]]);
});
