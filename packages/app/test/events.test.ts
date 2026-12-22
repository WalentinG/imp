import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '@imp/rules';
import { isMine, PUBLIC_EVENTS, visibleEvents } from '../src/events.ts';
import { begin, endTurn, type Party } from '../src/party.ts';
import { findWorld } from './world.ts';

const ME = 'england';
const types = (events: readonly GameEvent[]): string[] => visibleEvents(events, ME).map((event) => event.type);

test('Часть 3, вопрос 7: чужие войны, мир, просьбы о защите, бои, захваты, победы и колонии видны', () => {
  const events: GameEvent[] = [
    { type: 'diplomacy/war', data: { power: 'france', to: 'spain', reason: 'own' } },
    { type: 'diplomacy/peace', data: { power: 'france', to: 'spain' } },
    { type: 'diplomacy/pleaded', data: { minor: 'alba', attacker: 'france' } },
    { type: 'army/battle', data: { province: 7, attacker: 'france', defender: 'spain', won: true } },
    { type: 'navy/battle', data: { zone: 3, seeker: 'france', found: 'spain', winner: 'spain', ships: [] } },
    { type: 'army/captured', data: { power: 'france', from: 'spain', province: 7 } },
    { type: 'politics/captured', data: { power: 'france', from: 'spain', province: 7 } },
    { type: 'politics/fallen', data: { country: 'spain', power: 'france', provinces: [] } },
    { type: 'politics/won', data: { power: 'france', provinces: 20, needed: 20 } },
    { type: 'politics/colonized', data: { power: 'france', tribe: 'aztec' } },
    { type: 'politics/freed', data: { tribe: 'aztec' } },
  ];
  assert.deepEqual(types(events), [...PUBLIC_EVENTS]);
});

test('Часть 3, вопрос 7: чужих тайных событий нет — сделок, строек, науки, найма, отказов', () => {
  const events: GameEvent[] = [
    { type: 'trade/deal', data: { seller: 'france', buyer: 'spain', good: 'cloth', count: 2, price: 250 } },
    { type: 'civilians/roadBuilt', data: { power: 'france', from: 'a', to: 'b' } },
    { type: 'technology/learned', data: { power: 'france', tech: 'bayonet' } },
    { type: 'army/enlisted', data: { power: 'france', regiment: 'r1', kind: 'pikemen' } },
    { type: 'army/marched', data: { power: 'france', regiments: ['r1'], from: 4, to: 5 } },
    { type: 'diplomacy/allianceOffered', data: { power: 'france', to: 'spain' } },
    { type: 'diplomacy/orderDropped', data: { order: { power: 'france', order: 'declareWar', to: ME }, reason: 'уже война' } },
    { type: 'engine/orderRejected', data: { order: { power: 'france', order: 'attack', to: 3 }, reason: 'нет полка' } },
    { type: 'trade/priced', data: { good: 'cloth', from: 250, to: 260, demand: 2, supply: 1 } },
    { type: 'stock/spent' },
  ];
  assert.deepEqual(types(events), []);
});

test('Часть 3, вопрос 7: свои события видны все — хозяином, целью или стороной', () => {
  const events: GameEvent[] = [
    { type: 'technology/learned', data: { power: ME, tech: 'bayonet' } },
    { type: 'trade/deal', data: { seller: 'france', buyer: ME, good: 'cloth', count: 2, price: 250 } },
    { type: 'diplomacy/allianceOffered', data: { power: 'france', to: ME } },
    { type: 'stock/plundered', data: { power: 'france', from: ME, money: 100 } },
    { type: 'engine/orderRejected', data: { order: { power: ME, order: 'attack', to: 3 }, reason: 'нет полка' } },
    { type: 'navy/evaded', data: { zone: 3, seeker: 'france', evader: 'spain', ships: [{ id: 's1', owner: ME }] } },
  ];
  assert.equal(types(events).length, events.length);
});

test('Часть 3: за 30 ходов настоящей партии игрок не видит ни одного чужого тайного события', () => {
  const found = findWorld(1);
  let party: Party = begin(found, found.made.options.powers[0]!);
  const me = party.me;
  let seen = 0;
  let hidden = 0;
  for (let turn = 0; turn < 30; turn++) {
    party = endTurn(party);
    const visible = visibleEvents(party.events, me);
    seen += visible.length;
    hidden += party.events.length - visible.length;
    for (const event of visible) {
      const named = JSON.stringify(event.data ?? null).includes(`"${me}"`);
      assert.ok(PUBLIC_EVENTS.has(event.type) || named, `чужое тайное событие ${event.type}`);
      assert.ok(PUBLIC_EVENTS.has(event.type) || isMine(event, me));
    }
    for (const event of party.events) if ((event.data as { power?: string } | undefined)?.power === me) assert.ok(visible.includes(event), `своё событие ${event.type} скрыто`);
  }
  assert.ok(seen > 0 && hidden > 0, `видно ${seen}, скрыто ${hidden}`);
});
