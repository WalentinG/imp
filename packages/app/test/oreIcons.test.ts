import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ORES = ['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'];

test('Отзыв автора: у каждой найденной руды своя куча с киркой на карте', () => {
  const table = JSON.parse(readFileSync(new URL('../../atlas/assets/sprites.json', import.meta.url), 'utf8')) as { name: string }[];
  for (const ore of ORES) assert.ok(table.some((row) => row.name === `find-${ore}`), ore);
});
