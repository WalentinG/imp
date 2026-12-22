import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { CARGO, FIELD, PIER, PIT, WRECK } from '../src/mapThings.ts';

test('Все предметы на карте ссылаются на доступные картинки, дым движется только над огнём', () => {
  for (const [name, svg] of Object.entries({ pier: PIER, pit: PIT, field: FIELD, wreck: WRECK, cargo: CARGO })) {
    const burning = name === 'field' || name === 'wreck';
    const files = Array.from(svg.matchAll(/<image href="([^"]+)"/g), ([, file]) => file!);
    const item = `art/map/thing-${name}.webp`;
    assert.deepEqual(files, burning ? ['art/map/thing-smoke.webp', item] : [item]);
    assert.equal(svg.includes('class="app-smoke"'), burning);
    for (const file of files) assert.ok(existsSync(new URL('../' + file, import.meta.url)), file);
  }
});
