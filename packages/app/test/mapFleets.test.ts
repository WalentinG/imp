// Флоты и полки на карте: картинка сильнейшего, силу корабля считает движок (Щ24), скрытое не выдаётся.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewFor } from '@imp/rules';
import { seaZones, zoneCell } from '@imp/rules/board';
import { SHIP_KINDS, type ShipKind } from '@imp/rules/content';
import { NAVY, might, type Ship } from '@imp/rules/modules/navy';
import { ARMY, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { mapData, strongest, strongestRegiment } from '../src/mapData.ts';
import type { Party } from '../src/party.ts';
import { CAPITAL, ME, cell, isHidden, landfall, start } from './newWorld.ts';

const ship = (kind: ShipKind, more: Partial<Ship> = {}): Ship => ({ id: `${more.owner ?? ME}-${kind}-${more.at ?? 0}`, owner: ME, kind, damage: 0, points: 0, ...(more.at ? { mission: { kind: 'anchor', courage: 'normal' } } : {}), ...more });
const withShips = (party: Party, ...ships: Ship[]): Party => ({ ...party, game: { ...party.game, state: { ...party.game.state, modules: { ...party.game.state.modules, [NAVY]: { ships } } } } });
const fleets = (party: Party) => mapData(party.game, ME).board.fleets;

test('флот на карте: из каракки и линейного корабля рисуется линейный, ушёл он — каракка', () => {
  const party = start();
  assert.deepEqual(fleets(withShips(party, ship('shipOfTheLine'), ship('carrack'))).map((f) => [f.size, f.kind]), [[2, 'shipOfTheLine']]);
  const { zoneOf } = seaZones(party.game.board);
  const at = [...zoneOf].find(([id]) => !isHidden(party, party.game.board.cells[id]!))![1];
  const apart = fleets(withShips(party, ship('shipOfTheLine', { at }), ship('carrack')));
  const { x, y } = party.game.board.cells[zoneCell(party.game.board, at)]!;
  assert.deepEqual(apart.map((f) => [f.kind, f.x === x && f.y === y]).sort(), [['carrack', false], ['shipOfTheLine', true]]);
  assert.deepEqual(fleets(withShips(party, ship('carrack'))).map((f) => f.kind), ['carrack']);
});

test('флот на карте: повреждённый сильный корабль уступает целому, когда его мощь меньше; при равенстве — поздний вид', () => {
  const hurt = ship('shipOfTheLine', { damage: 90 });
  assert.ok(might([hurt]) < might([ship('frigate')]));
  assert.equal(strongest([hurt, ship('frigate')]), 'frigate');
  assert.equal(strongest([ship('shipOfTheLine', { damage: 10 }), ship('frigate')]), 'shipOfTheLine');
  assert.equal(strongest([]), undefined);
  // Равная мощь разных видов: ищем пару по урону, а не придумываем её.
  const all = SHIP_KINDS.flatMap((kind) => Array.from({ length: 100 }, (_, damage) => ship(kind, { damage })));
  const seen = new Map<number, Ship>();
  const twins = all.flatMap((s) => {
    const known = seen.get(might([s]));
    if (!known) seen.set(might([s]), s);
    return known && known.kind !== s.kind ? [[known, s] as const] : [];
  });
  assert.ok(twins.length > 0);
  for (const [early, late] of twins) assert.deepEqual([strongest([early, late]), strongest([late, early])], [late.kind, late.kind]);
});

test('флот на карте: чужой флот в закрытых водах не выдаётся ни местом, ни видом', () => {
  const party = start();
  const at = seaZones(party.game.board).zoneOf.get(cell(party, { x: CAPITAL.x, y: CAPITAL.y + 1 }).id)!;
  const foreign = [ship('ironclad', { owner: 'spain', at }), ship('carrack')];
  const { board } = mapData(withShips(party, ...foreign).game, ME);
  assert.doesNotMatch(JSON.stringify(board), /ironclad/);
  assert.deepEqual(board.fleets.map((f) => [f.owner, f.kind]), [[ME, 'carrack']]);
  // Те же воды открыты — флот виден. Остальное в снимке — как у движка.
  const open = withShips(landfall(party), ...foreign);
  assert.deepEqual(mapData(open.game, ME).board.fleets.map((f) => [f.owner, f.kind]).sort(), [[ME, 'carrack'], ['spain', 'ironclad']]);
  assert.deepEqual(mapData(open.game, ME).board.fleets.map(({ kind: _, ...fleet }) => fleet), viewFor(open.game, ME).fleets);
});

test('полки на карте: рисуется сильнейший; при потерях уступает целому, при равенстве — поздний вид', () => {
  const regiment = (kind: Regiment['kind'], losses = 0): Pick<Regiment, 'kind' | 'losses' | 'points'> => ({ kind, losses, points: 0 });
  assert.equal(strongestRegiment([regiment('levies'), regiment('guards'), regiment('pikemen')]), 'guards');
  assert.equal(strongestRegiment([regiment('guards', 45), regiment('knights')]), 'knights');
  assert.deepEqual([strongestRegiment([regiment('halberdiers'), regiment('horseArtillery')]), strongestRegiment([regiment('horseArtillery'), regiment('halberdiers')])], ['horseArtillery', 'horseArtillery']);
  assert.equal(strongestRegiment([]), undefined);
  const party = start();
  const { board } = mapData(party.game, ME);
  const { regiments } = party.game.state.modules[ARMY] as ArmyState;
  assert.ok(board.armies.length > 0);
  for (const { owner, kind } of board.armies) assert.ok(regiments.some((r) => r.owner === owner && r.kind === kind), owner);
  assert.deepEqual(board.armies.map(({ kind: _, ...army }) => army), viewFor(party.game, ME).armies);
});
