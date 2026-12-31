// Чужой флот под касанием: состав виден, лишнее не выдаётся.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaZones, zoneCell } from '@imp/rules/board';
import { NAVY, type Ship } from '@imp/rules/modules/navy';
import { seenOf } from '../src/draft.ts';
import { foreignFleet } from '../src/foreignFleet.ts';
import type { Party } from '../src/party.ts';
import { CAPITAL, ME, cell, isHidden, landfall, start } from './newWorld.ts';

const ship = (id: string, more: Partial<Ship>): Ship => ({ id, owner: 'spain', kind: 'carrack', damage: 0, points: 0, ...more });
const withShips = (party: Party, ...ships: Ship[]): Party => ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [NAVY]: { ships } } } } });
const look = (party: Party, at: number) => {
  const { x, y } = party.game.board.cells[at]!;
  return foreignFleet(seenOf(party), ME, { x, y, owner: 'spain' });
};

test('Просьба автора: чужой флот — виды, счёт, корпус, огонь и трюмы; дозор не выдаётся, свой флот и пустая вода — ничего', () => {
  const party = start();
  const { board } = party.game;
  const zone = [...seaZones(board).zoneOf].find(([id]) => !isHidden(party, board.cells[id]!))![1];
  const mission = { kind: 'patrol', courage: 'normal' } as const;
  const met = withShips(party, ship('a', { at: zone, mission }), ship('b', { at: zone, mission, damage: 40 }), ship('c', { at: zone, mission, kind: 'shipOfTheLine' }), ship('d', { owner: ME, at: zone, mission }));
  const fleet = look(met, zoneCell(board, zone))!;
  assert.deepEqual(fleet.kinds, [{ kind: 'shipOfTheLine', count: 1, hull: 100 }, { kind: 'carrack', count: 2, hull: 80 }]);
  assert.deepEqual([fleet.owner, fleet.port, fleet.landing], ['spain', false, null]);
  assert.ok(fleet.fire > 0 && fleet.holds > 0);
  assert.doesNotMatch(JSON.stringify(fleet), /patrol/);
  assert.equal(look(party, zoneCell(board, zone)), null);
  const { x, y } = board.cells[zoneCell(board, zone)]!;
  assert.equal(foreignFleet(seenOf(met), ME, { x, y, owner: ME }), null);
});

test('Чужой флот в закрытых водах молчит, в открытых — виден', () => {
  const party = start();
  const at = seaZones(party.game.board).zoneOf.get(cell(party, { x: CAPITAL.x, y: CAPITAL.y + 1 }).id)!;
  const spot = zoneCell(party.game.board, at);
  assert.equal(look(withShips(party, ship('a', { at })), spot), null);
  assert.equal(look(withShips(landfall(party), ship('a', { at })), spot)?.kinds[0]?.count, 1);
});
