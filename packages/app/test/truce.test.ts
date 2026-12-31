// Мир и союз посреди хода: спрашивают до боёв, согласие действует в этот же ход (Ю3, Ю5).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Order } from '@imp/rules';
import { borders } from '@imp/rules/board';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { DIPLOMACY, atWar, type DiplomacyState } from '@imp/rules/modules/diplomacy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { diplomacy } from '../src/countryOrders.ts';
import { seenOf } from '../src/draft.ts';
import { attack } from '../src/forceOrders.ts';
import { answered, offersAfter } from '../src/offers.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { treatiesAsked } from '../src/truce.ts';
import { findWorld } from './world.ts';

const [ME, FOE] = ['england', 'spain'];
const calm = begin(findWorld(1), ME);
const { board, state } = calm.game;
const politics = state.modules[POLITICS] as PoliticsState;
const mine = Object.keys(politics.owners).map(Number).filter((p) => politics.owners[p] === ME && p !== board.cells[capitalOf(politics, ME)]!.province);
const [weak, next] = mine.flatMap((p) => mine.filter((q) => borders(board, p, q)).map((q) => [p, q] as const))[0]!;
const troop = (owner: string, province: number, n: number): Regiment => ({ id: `${owner}-guards-${n}`, owner, kind: 'guards', province, losses: 0, points: 0 }) as Regiment;
const army = [1, 2, 3, 4].map((n) => troop(FOE, next, n));
const ties = state.modules[DIPLOMACY] as DiplomacyState;
/** Война, и испанцы стоят у границы. */
const war = (more: Partial<DiplomacyState> = {}): Party => ({ ...calm, game: { ...calm.game, state: { ...state, modules: { ...state.modules,
  [POLITICS]: { ...politics, owners: { ...politics.owners, [next]: FOE } },
  [DIPLOMACY]: { ...ties, wars: [[ME, FOE]], ...more },
  [ARMY]: { regiments: [...(state.modules[ARMY] as ArmyState).regiments, troop(ME, weak, 1), ...army] } satisfies ArmyState } } } });
const rivals: Order[] = [attack(FOE, army.map((r) => r.id), weak), { power: FOE, order: 'peace', to: ME }];
const fought = (party: Party): boolean => party.events.some((e) => e.type === 'army/battle' && (e.data as { province: number }).province === weak);

test('мира просят до боёв: согласился — мир в этот же ход, атаки обеих сторон отменены', () => {
  const party = { ...war(), draft: [attack(ME, [`${ME}-guards-1`], next)] };
  const [offer, ...rest] = treatiesAsked(party, rivals);
  assert.deepEqual([offer!.kind, offer!.from, rest.length], ['peace', FOE, 0]);
  const after = endTurn(party, answered(party.draft, ME, offer!, true), rivals);
  assert.equal(atWar(diplomacy(seenOf(after)), ME, FOE), false);
  assert.ok(!after.events.some((e) => e.type === 'army/battle'));
  assert.equal(after.events.filter((e) => e.type === 'army/orderDropped' && (e.data as { reason: string }).reason === 'мир').length, 2);
});

test('отказал — война и атака идут своим чередом', () => {
  const party = war();
  const [offer] = treatiesAsked(party, rivals);
  const after = endTurn(party, answered(party.draft, ME, offer!, false), rivals);
  assert.equal(atWar(diplomacy(seenOf(after)), ME, FOE), true);
  assert.ok(fought(after));
});

test('не спрашивают: войны нет, просят не меня, я уже предложил мир сам', () => {
  assert.deepEqual(treatiesAsked(calm, rivals), []);
  assert.deepEqual(treatiesAsked(war(), [{ power: FOE, order: 'peace', to: 'france' }]), []);
  assert.deepEqual(treatiesAsked({ ...war(), draft: [{ power: ME, order: 'peace', to: FOE }] }, rivals), []);
  assert.deepEqual(treatiesAsked(war({ offers: [[ME, FOE]] }), rivals), []);
});

test('союз предлагают до боёв: согласился — союз и общая война в этот же ход (Ы34)', () => {
  const FRIEND = 'france';
  const offers: Order[] = [{ power: FRIEND, order: 'ally', to: ME }];
  const party = war({ wars: [[FOE, ME], [FRIEND, 'sweden']] });
  const [offer, ...rest] = treatiesAsked(party, offers);
  assert.deepEqual([offer!.kind, offer!.from, offer!.wars, rest.length], ['ally', FRIEND, { theirs: [FOE], mine: ['sweden'] }, 0]);
  const after = endTurn(party, answered(party.draft, ME, offer!, true), offers);
  const now = diplomacy(seenOf(after));
  assert.deepEqual([atWar(now, FRIEND, FOE), atWar(now, ME, 'sweden')], [true, true]);
  assert.equal(offersAfter(after).filter((o) => o.kind === 'ally').length, 0);
  // Отказал — после хода о том же союзе не спрашивают.
  const alone = endTurn(party, party.draft, offers);
  assert.deepEqual([atWar(diplomacy(seenOf(alone)), FRIEND, FOE), offersAfter(alone).length], [false, 0]);
});
