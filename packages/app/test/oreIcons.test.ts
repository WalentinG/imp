// Руда на карте и в «Хозяйстве» — одна картинка: номера в `atlas` и порядок листа иконок совпадают.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ICONS } from '../src/icons.ts';

test('Отзыв автора: найденная руда на карте — та же иконка, что в производстве', () => {
  const [, list] = readFileSync(new URL('../../atlas/assets/things.js', import.meta.url), 'utf8').match(/const ORES=\{(.+?)\}/)!;
  const ores = list!.split(',').map((pair) => pair.split(':') as [string, string]);
  assert.equal(ores.length, 8);
  for (const [ore, place] of ores) assert.equal(ICONS[Number(place)], ore);
});
