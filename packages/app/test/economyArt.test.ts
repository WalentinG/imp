import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { RECIPE_IDS, REGIMENT_KINDS, SHIP_KINDS, UNIT_KINDS, WORKER_LEVELS } from '@imp/rules/content';
import { ART, artUrl, type ArtGroup } from '../src/economyArt.ts';
import { lacking } from '../src/economyCards.ts';
import { withCount, type Line } from '../src/economyOrders.ts';
import { seenOf } from '../src/draft.ts';
import { begin, findWorld } from '../src/party.ts';

const root = new URL('../', import.meta.url);

test('Хозяйство: у каждого рецепта и уровня рабочих есть картинка', () => {
  const has = (group: ArtGroup, names: readonly string[]): void => names.forEach((name) => {
    const url = artUrl(group, name);
    assert.ok(url && existsSync(new URL(url, root)), `${group}/${name}`);
  });
  has('workshops', [...RECIPE_IDS, 'plot', 'warehouse']);
  has('workers', [...WORKER_LEVELS, 'sick', 'labor', 'recruit', 'train']);
});

test('Хозяйство: список картинок совпадает с папкой, а имена отрядов, полков и кораблей — с content', () => {
  for (const group of Object.keys(ART) as ArtGroup[]) {
    const folder = new URL(`art/economy/${group}/`, root);
    const files = existsSync(folder) ? readdirSync(folder).map((file) => file.replace('.webp', '')) : [];
    assert.deepEqual(files.sort(), [...ART[group]].sort(), group);
  }
  const kinds: [ArtGroup, readonly string[]][] = [['units', UNIT_KINDS], ['regiments', REGIMENT_KINDS], ['ships', SHIP_KINDS]];
  for (const [group, names] of kinds) for (const name of ART[group]) assert.ok(names.includes(name), `${group}/${name}`);
});

test('Хозяйство: нехватка названа кодом товара, труда и крестьян — по нему ставится иконка', () => {
  const found = findWorld(1);
  const party = begin(found, found.made.options.powers[0]!);
  const seen = seenOf(party);
  const asks: [Line, number][] = [[{ order: 'produce', of: 'lumber' }, 9], [{ order: 'enlist', of: 'levies' }, 9]];
  const draft = asks.reduce((d, [line, n]) => withCount(seen, d, party.me, line, n), party.draft);
  assert.deepEqual([...lacking(seen, draft, party.me).keys()].sort(), ['cloth', 'labor', 'peasant', 'timber']);
});
