import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { seenOf } from '../src/draft.ts';
import { begin, findWorld } from '../src/party.ts';
import { draftSound } from '../src/sounds.ts';

const ME = 'holland';
const party = begin(findWorld(1), ME);
const seen = seenOf(party);
const unit = (seen.state.modules[CIVILIANS] as CiviliansState).units.find((u) => u.power === ME)!;
const on = (code: string) => {
  const cell = seen.board.cells.find((c) => c.code === code)!;
  return { power: ME, order: 'improve', unit: unit.id, x: cell.x, y: cell.y };
};

test('Звуки: работа строителя звучит по клетке — лес рубят, горы бьют киркой, пашню пашут', () => {
  assert.equal(draftSound(seen, [], [on('F')]), 'chop');
  assert.equal(draftSound(seen, [], [on('M')]), 'pick');
  assert.equal(draftSound(seen, [], [on('g')]), 'hoe');
});

test('Звуки: у приказа свой звук, снятый приказ щёлкает, без перемен тихо', () => {
  const prospect = { power: ME, order: 'prospect', unit: unit.id };
  assert.equal(draftSound(seen, [], [prospect]), 'pick');
  assert.equal(draftSound(seen, [], [{ power: ME, order: 'sail', ships: [] }]), 'waves');
  assert.equal(draftSound(seen, [], [{ power: ME, order: 'war', target: 'spain' }]), 'horn');
  assert.equal(draftSound(seen, [prospect], [prospect]), null);
  assert.equal(draftSound(seen, [prospect], []), 'cancel');
});
