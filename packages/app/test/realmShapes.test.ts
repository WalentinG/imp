import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seenOf } from '../src/draft.ts';
import { begin, findWorld } from '../src/party.ts';
import { outline, realmMap } from '../src/realmShapes.ts';
import { ME, landfall, start } from './newWorld.ts';

const loops = (path: string): number => path.split('M').length - 1;

test('Страны: контур замкнут, дыра и отдельный кусок — свои контуры', () => {
  assert.equal(outline([{ x: 0, y: 0 }]), 'M0 2.5Q0 0 2.5 0L7.5 0Q10 0 10 2.5L10 7.5Q10 10 7.5 10L2.5 10Q0 10 0 7.5Z');
  assert.equal(loops(outline([{ x: 0, y: 0 }, { x: 1, y: 0 }])), 1);
  assert.equal(loops(outline([{ x: 0, y: 0 }, { x: 5, y: 0 }])), 2);
  const ring = [0, 1, 2].flatMap((y) => [0, 1, 2, 3].map((x) => ({ x, y }))).filter(({ x, y }) => x !== 1 || y !== 1);
  assert.equal(loops(outline(ring)), 2);
});

test('Страны: в Старом Свете есть все державы, а середина каждой — внутри рисунка', () => {
  const found = findWorld(1);
  const party = begin(found, found.made.options.powers[0]!);
  const map = realmMap(seenOf(party), party.me, false)!;
  const ids = map.shapes.map((s) => s.id);
  for (const power of found.made.options.powers) assert.ok(ids.includes(power), power);
  const [left, top, width, height] = map.box;
  for (const { id, x, y } of map.shapes) assert.ok(x > left && x < left + width && y > top && y < top + height, id);
});

test('Страны: Нового Света до открытия нет, после — только знакомые племена', () => {
  assert.equal(realmMap(seenOf(start()), ME, true), null);
  assert.deepEqual(realmMap(seenOf(landfall(start())), ME, true)!.shapes.map((s) => s.id), ['inca']);
});
