// Каркас экрана: масштаб сцены и картинки меню-ленты.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { scaleOf } from '../src/fit.ts';

test('Масштаб: сцена ПК входит в окно целиком, высоту берёт всю, телефон — 390 единиц в ширину', () => {
  for (const [w, h] of [[1440, 900], [1280, 720], [1920, 1080], [1024, 768]] as const) {
    const { k, tall, dock } = scaleOf(w, h, true);
    assert.ok(1440 * k <= w + 0.01 && tall >= 899.99, `${w}×${h}`);
    assert.ok(Math.abs(tall * k - h) < 0.01);
    assert.equal(dock, k);
  }
  assert.deepEqual(scaleOf(390, 844, false), { k: 1, tall: 844, dock: 1 });
  assert.ok(390 * scaleOf(375, 667, false).k <= 375);
});

test('Каркас: все картинки art/shell из стилей и меню лежат на месте', () => {
  const root = new URL('../', import.meta.url);
  const css = readFileSync(new URL('shell.css', root), 'utf8');
  const menu = readFileSync(new URL('src/menuRibbon.ts', root), 'utf8');
  const files = [...[...css.matchAll(/url\((art\/[^)]+)\)/g)].map((m) => m[1]!), ...[...menu.matchAll(/'(m_\w+)'/g)].map((m) => `art/shell/${m[1]}.svg`), 'art/shell/back.svg'];
  assert.ok(files.length > 14);
  assert.deepEqual(files.filter((f) => !existsSync(new URL(f, root))), []);
});
