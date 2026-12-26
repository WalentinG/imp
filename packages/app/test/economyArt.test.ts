import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { REGIMENT_KINDS, SETTLED, SHIP_KINDS, UNIT_KINDS, WORKER_LEVELS } from '@imp/rules/content';
import { ART, artUrl, type ArtGroup } from '../src/economyArt.ts';

const root = new URL('../', import.meta.url);

test('Хозяйство: у каждого уровня рабочих, отряда, полка и корабля есть картинка', () => {
  const has = (group: ArtGroup, names: readonly string[]): void => names.forEach((name) => {
    const url = artUrl(group, name);
    assert.ok(url && existsSync(new URL(url, root)), `${group}/${name}`);
  });
  has('workers', [...WORKER_LEVELS, 'sick']);
  has('units', UNIT_KINDS);
  has('regiments', REGIMENT_KINDS);
  for (const kind of Object.keys(SETTLED)) assert.ok(artUrl('regiments', kind), kind); // Й15: племя без своей картинки — полком, которым станет
  has('ships', SHIP_KINDS);
});

test('Хозяйство: список картинок совпадает с папкой', () => {
  for (const group of Object.keys(ART) as ArtGroup[]) {
    const folder = new URL(`art/economy/${group}/`, root);
    const files = existsSync(folder) ? readdirSync(folder).map((file) => file.replace('.webp', '')) : [];
    assert.deepEqual(files.sort(), [...ART[group]].sort(), group);
  }
});
