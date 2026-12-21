// Все листы стилей грузятся разом: одно имя класса в двух листах — и поздний лист молча ломает чужой экран.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
/** Прежние пары: разные экраны живут с ними, новых не добавлять — дайте классу своё имя. */
const OLD = new Set(['row', 'why', 'shelf', 'side', 'goods']);

test('Стили: класс сам по себе описан только в одном листе', () => {
  const homes = new Map<string, Set<string>>();
  for (const file of ['index.html', ...readdirSync(root).filter((f) => f.endsWith('.css'))]) {
    const text = readFileSync(new URL(file, root), 'utf8');
    const css = (file === 'index.html' ? /<style>([^]*?)<\/style>/.exec(text)![1]! : text).replace(/\/\*[^]*?\*\//g, '');
    for (const [, selectors] of css.matchAll(/([^{}]+)\{[^{}]*\}/g))
      for (const s of selectors!.split(',')) {
        const name = /^\.([\w-]+)$/.exec(s.trim())?.[1];
        if (name && !OLD.has(name)) homes.set(name, (homes.get(name) ?? new Set()).add(file));
      }
  }
  assert.ok(homes.size > 100);
  assert.deepEqual([...homes].filter(([, files]) => files.size > 1).map(([name, files]) => `.${name}: ${[...files].join(', ')}`), []);
});
