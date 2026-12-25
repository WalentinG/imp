// Чужая высадка на карте: Щ53.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaZones } from '../src/board/index.ts';
import { seenBy, shipCell, viewFor } from '../src/index.ts';
import { coastTouches } from '../src/board/index.ts';
import { nav, patch } from './helpers.ts';
import { islands } from './islands.ts';

const game = islands();
const TO = 3; // столица Англии
const zone = seaZones(game.board).cells.findIndex((_, i) => coastTouches(game.board, TO, i + 1)) + 1;
const foe = nav(game).ships.find((s) => s.owner === 'france')!;
const having = (mission: object) => patch(game, 'navy', { ships: nav(game).ships.map((s) => (s.id === foe.id ? { ...s, at: zone, mission: { courage: 'normal', ...mission } } : s)) });

test('Щ53: чужую высадку видно, корабль стоит у берега цели; хозяин видит его там, куда послал', () => {
  const landing = having({ kind: 'landing', to: TO });
  assert.deepEqual(nav(seenBy(landing, 'england')).ships.find((s) => s.id === foe.id)!.mission, { courage: 'normal', kind: 'landing', to: TO });
  const cell = game.board.cells[shipCell(landing, 'england')(nav(landing).ships.find((s) => s.id === foe.id)!)!]!;
  assert.equal(seaZones(game.board).zoneOf.get(cell.id), zone);
  assert.ok(cell.neighbors.some((n) => game.board.cells[n]!.province === TO));
  assert.ok(viewFor(landing, 'england').fleets.some((f) => f.owner === 'france' && f.x === cell.x && f.y === cell.y));
  assert.deepEqual(viewFor(seenBy(landing, 'england'), 'england'), viewFor(landing, 'england'));
  assert.deepEqual(viewFor(landing, 'france').fleets, viewFor(having({ kind: 'anchor' }), 'france').fleets);
});

test('Щ53: дозор остаётся тайной', () => {
  assert.equal(nav(seenBy(having({ kind: 'patrol' }), 'england')).ships.find((s) => s.id === foe.id)!.mission!.kind, 'anchor');
});
