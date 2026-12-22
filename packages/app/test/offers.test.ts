import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answered, offersTo } from '../src/offers.ts';
import { begin } from '../src/party.ts';
import { findWorld } from './world.ts';

const start = () => begin(findWorld(1), 'spain');

test('Предложения: мир и союз игроку — карточкой, ответ — приказ в черновике', () => {
  const party = { ...start(), events: [
    { type: 'diplomacy/peaceOffered', data: { power: 'england', to: 'spain' } },
    { type: 'diplomacy/allianceOffered', data: { power: 'france', to: 'spain' } },
    { type: 'diplomacy/allianceOffered', data: { power: 'france', to: 'holland' } },
  ] };
  const offers = offersTo(party);
  assert.deepEqual(offers.map((o) => [o.kind, o.from, o.order, o.taken]), [['peace', 'england', 'peace', false], ['ally', 'france', 'ally', false]]);
  const draft = answered(party.draft, party.me, offers[1]!, true);
  assert.ok(draft.some((o) => o.order === 'ally' && o.to === 'france'));
  const after = offersTo({ ...party, draft });
  assert.equal(after[1]!.taken, true);
  assert.deepEqual(answered(draft, party.me, after[1]!, false), party.draft);
});

test('Предложения: мир, заключённый в этот же ход, не спрашивается', () => {
  const party = { ...start(), events: [
    { type: 'diplomacy/peaceOffered', data: { power: 'england', to: 'spain' } },
    { type: 'diplomacy/peace', data: { power: 'spain', to: 'england' } },
  ] };
  assert.equal(offersTo(party).length, 0);
});
