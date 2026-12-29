import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { seenOf } from '../src/draft.ts';
import { begin } from '../src/party.ts';
import { draftSound, turnSounds } from '../src/sounds.ts';
import { findWorld } from './world.ts';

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

test('Звуки: конец хода — печать; свой бой — пушки, открытые земли — горн, сдача молчит', () => {
  const battle = { type: 'army/battle', data: { attacker: 'spain', defender: ME } };
  const found = { type: 'civilians/discovered', data: { power: ME, cells: [0] } };
  const other = { type: 'army/battle', data: { attacker: 'spain', defender: 'france' } };
  assert.deepEqual(turnSounds({ ...party, events: [other] }).map(([s]) => s), ['seal']);
  assert.deepEqual(turnSounds({ ...party, events: [battle, found] }).map(([s]) => s), ['seal', 'cannon', 'fanfare']);
  assert.deepEqual(turnSounds({ ...party, resigned: true }).map(([s]) => s), ['seal']);
});
