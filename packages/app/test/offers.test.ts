import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIPLOMACY, type DiplomacyState } from '@imp/rules/modules/diplomacy';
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

test('Вызов союзника: «Вступить» — война напавшему, а не союзнику', () => {
  const fresh = start();
  const state = fresh.game.state.modules[DIPLOMACY] as DiplomacyState;
  const party = { ...fresh, game: { ...fresh.game, state: { ...fresh.game.state, modules: { ...fresh.game.state.modules, [DIPLOMACY]: { ...state, calls: [{ ally: 'spain', victim: 'sweden', attacker: 'england' }] } } } } };
  const [call] = offersTo(party);
  assert.deepEqual([call!.kind, call!.from, call!.to, call!.order], ['call', 'sweden', 'england', 'war']);
  const draft = answered(party.draft, party.me, call!, true);
  assert.ok(draft.some((o) => o.order === 'war' && o.to === 'england'));
  assert.equal(offersTo({ ...party, draft })[0]!.taken, true);
});
