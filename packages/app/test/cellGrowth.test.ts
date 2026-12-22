import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { LEVEL_WORK } from '@imp/rules/content';
import { carryOf, growthOf } from '../src/cellGrowth.ts';
import { turnsWord } from '../src/cellFacts.ts';
import { civilians } from '../src/cellInfo.ts';
import { seenOf } from '../src/draft.ts';
import { begin } from '../src/party.ts';
import { findWorld } from './world.ts';

const party = begin(findWorld(1), 'england');
const seen = seenOf(party);
const owners = viewFor(party.game, party.me).owners;
const land = civilians(seen);
const mine = seen.board.cells.filter((c) => c.terrain && !c.terrain.water && !c.terrain.needsSurvey && c.terrain.resource && owners[c.province] === party.me);

test('К2–К5, Г13: карточка — сколько даёт сейчас и на следующем уровне, цена подъёма', () => {
  const ring = mine.find((c) => (land.levels[c.id] ?? 0) === 1)!;
  const g = growthOf(seen, party.me, ring, party.me)!;
  assert.equal(g.now, 1);
  assert.equal(g.next?.amount, 2);
  assert.deepEqual(g.next?.cost, LEVEL_WORK[2]!.cost);
  assert.ok(g.ours);
});

test('У15: уровень выше предела без науки закрыт, и названа наука', () => {
  const g = growthOf(seen, party.me, mine.find((c) => c.terrain!.resource === 'grain')!, party.me)!;
  assert.equal(g.lock?.level, 2);
  assert.ok(g.lock?.tech);
});

test('П5, П6: своя клетка без дороги — товар не доедет, исправит инженер', () => {
  const far = mine.map((c) => carryOf(seen, party.me, c, 1)).find((c) => !c.land && !c.water);
  assert.deepEqual(far?.fix, { by: 'engineer' });
  const near = carryOf(seen, party.me, mine.find((c) => (land.levels[c.id] ?? 0) === 1)!, 1);
  assert.ok(near.land > 0 && near.reach === 1 && !near.fix);
});

test('Слова ходов', () => assert.deepEqual([1, 2, 5, 11, 22].map(turnsWord), ['1 ход', '2 хода', '5 ходов', '11 ходов', '22 хода']));
