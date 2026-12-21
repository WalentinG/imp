import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { seenOf } from '../src/draft.ts';
import { begin, endTurn, findWorld } from '../src/party.ts';
import { arrived, roadless, workerFor } from '../src/supply.ts';
import { FAR, unitAnswer, unitHints } from '../src/tapActions.ts';

const party = begin(findWorld(1), 'england');
const seen = seenOf(party);
const land = seen.state.modules[CIVILIANS] as CiviliansState;
const builder = land.units.find((u) => u.power === 'england' && u.kind === 'builder') as Unit;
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
