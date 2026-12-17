import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { REGIMENT_KINDS, SHIP_KINDS, UNIT_KINDS, WORKER_LEVELS } from '@imp/rules/content';
import { ART, artUrl, type ArtGroup } from '../src/economyArt.ts';

const root = new URL('../', import.meta.url);

test('Хозяйство: у каждого уровня рабочих, отряда и корабля есть картинка', () => {
  const has = (group: ArtGroup, names: readonly string[]): void => names.forEach((name) => {
    const url = artUrl(group, name);
    assert.ok(url && existsSync(new URL(url, root)), `${group}/${name}`);
  });
  has('workers', [...WORKER_LEVELS, 'sick']);
  has('units', UNIT_KINDS);
  has('ships', SHIP_KINDS);
});

test('Хозяйство: список картинок совпадает с папкой, а имена полков — с content', () => {
  for (const group of Object.keys(ART) as ArtGroup[]) {
    const folder = new URL(`art/economy/${group}/`, root);
    const files = existsSync(folder) ? readdirSync(folder).map((file) => file.replace('.webp', '')) : [];
    assert.deepEqual(files.sort(), [...ART[group]].sort(), group);
  }
  for (const name of ART.regiments) assert.ok((REGIMENT_KINDS as readonly string[]).includes(name), name);
});
