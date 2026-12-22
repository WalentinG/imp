// Карта-атлас без экрана: что на листе, чья точка, где имена.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '@imp/rules';
import { sheetOf, type World } from '../src/atlasCells.ts';
import { atlasLand, distance, type AtlasLand } from '../src/atlasLand.ts';
import { nameSpots } from '../src/atlasNames.ts';
import { attitudeOf } from '../src/countryTies.ts';
import { diplomacy } from '../src/countryOrders.ts';
import { seenOf } from '../src/draft.ts';
import { begin, politics } from '../src/party.ts';
import { provinceCell } from '../src/places.ts';
import { heldTowns } from '../src/standing.ts';
import { hiddenCells } from '../src/unknown.ts';
import { ME, landfall, start } from './newWorld.ts';
import { findWorld } from './world.ts';

const [W, H] = [800, 320];
const landOf = (seen: Game, me: string, world: World): AtlasLand | null => {
  const sheet = sheetOf(seen, me, world, W, H);
  return sheet && atlasLand(sheet, W, H);
};
const first = (): { seen: Game; me: string; powers: readonly string[] } => {
  const found = findWorld(1);
  const { powers } = found.made.options;
  const party = begin(found, powers[0]!);
  return { seen: seenOf(party), me: party.me, powers };
};

test('Атлас: в Старом Свете есть все державы, у каждой страны имя на своей земле и на листе', () => {
  const { seen, me, powers } = first();
  const land = landOf(seen, me, 'old')!;
  for (const power of powers) assert.ok(land.owners.includes(power), power);
  const spots = nameSpots(land, () => ({ width: 60, height: 16 }));
  assert.deepEqual(spots.map((s) => s.id).sort(), [...land.owners].sort());
  for (const { id, x, y } of spots) assert.equal(land.owners[land.own[y * W + x]!], id);
});

test('Атлас: город области после сглаживания стоит на земле своей страны', () => {
  const { seen, me } = first();
  const sheet = sheetOf(seen, me, 'old', W, H)!;
  const land = atlasLand(sheet, W, H);
  const { owners } = politics(seen);
  const towns = heldTowns(seen, me, (id) => id);
  assert.ok(towns.length > 20);
  for (const { x, y, color } of towns) {
    const spot = sheet.at(x, y)!;
    const [dx, dy] = land.warp(Math.round(spot.x), Math.round(spot.y));
    assert.equal(land.owners[land.own[Math.round(spot.y - dy) * W + Math.round(spot.x - dx)]!], color);
  }
  assert.ok(Object.keys(owners).every((p) => !provinceCell(seen, me, Number(p)) || sheet.at(...Object.values(provinceCell(seen, me, Number(p))!) as [number, number])));
});

test('Атлас: Нового Света до открытия нет, после — только знакомые племена, закрытых клеток на листе нет', () => {
  assert.equal(landOf(seenOf(start()), ME, 'new'), null);
  const seen = seenOf(landfall(start()));
  assert.deepEqual(landOf(seen, ME, 'new')!.owners, ['inca']);
  assert.deepEqual(landOf(seenOf(start()), ME, 'both')!.owners.includes('inca'), false);
  const sheet = sheetOf(seen, ME, 'both', W, H)!;
  const hidden = hiddenCells(seen, ME);
  assert.ok(hidden.size > 0);
  for (const id of hidden) {
    const { x, y } = seen.board.cells[id]!;
    assert.equal(sheet.at(x, y), null);
  }
});

test('Атлас: расстояние считается до ближайшей чужой точки', () => {
  // Поля одного цвета, посередине полоса: расстояние растёт от границы в обе стороны.
  const near = distance(Int16Array.from({ length: 180 }, (_, i) => (i % 20 >= 8 && i % 20 < 13 ? 1 : 0)), 20, 9);
  assert.deepEqual([...near.slice(84, 93)], [3.5, 2.5, 1.5, 0.5, 0.5, 1.5, 2.5, 1.5, 0.5]);
});

test('Атлас: краска отношений — война важнее союза и чисел, друг среди малых с 50, среди держав выше нуля', () => {
  const { seen, me, powers } = first();
  const other = powers[1]!;
  const base = diplomacy(seen);
  const minor = Object.keys(base.relations[me]!)[0]!;
  const say = (state: typeof base, id: string): string => attitudeOf(state, me, id, powers.includes(id));
  const with50 = (n: number): typeof base => ({ ...base, relations: { ...base.relations, [me]: { ...base.relations[me], [minor]: n } } });
  assert.equal(say(base, me), 'me');
  assert.deepEqual([say(with50(49), minor), say(with50(50), minor)], ['even', 'friend']);
  const allied = { ...base, alliances: [[me, other].sort().join('|')] };
  assert.equal(say(allied, other), 'ally');
  assert.equal(say({ ...allied, wars: [[me, other]] as [string, string][] }, other), 'war');
});
