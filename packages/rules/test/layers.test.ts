// Проверка архитектуры: слои импортируют только вниз, модули правил — друг друга
// только через api.ts, в src нет ничего, что ломает повторяемость.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '../src');
const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => join(src, f));
const rel = (file: string) => relative(src, file).split('\\').join('/');

/** Слой файла: core, content, board, engine, module:<имя>, view или root. */
function layer(path: string): string {
  const [top, name] = path.split('/');
  if (top === 'modules' && name && path.split('/').length > 2) return `module:${name}`;
  return ['core', 'content', 'board', 'engine', 'view'].includes(top!) ? top! : 'root';
}

const BELOW: Record<string, string[]> = {
  core: [],
  content: ['core'],
  board: ['core', 'content'],
  engine: ['core', 'content', 'board'],
};

function allowed(fromPath: string, toPath: string): boolean {
  const from = layer(fromPath);
  const to = layer(toPath);
  if (from === to || from === 'root') return true;
  // Модуль и view видят нижние слои, а модули — только через их api.ts. view не видит никто, кроме корня.
  if (from.startsWith('module:') || from === 'view') {
    if (['core', 'content', 'board', 'engine'].includes(to)) return true;
    return to.startsWith('module:') && toPath.endsWith('/api.ts');
  }
  return BELOW[from]?.includes(to) ?? false;
}

test('импорты идут только вниз по слоям', () => {
  const bad: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const [, spec] of text.matchAll(/from\s+'([^']+)'/g)) {
      if (!spec!.startsWith('.')) {
        bad.push(`${rel(file)} → ${spec} (в src только свои файлы)`);
        continue;
      }
      const target = rel(resolve(dirname(file), spec!));
      if (!allowed(rel(file), target)) bad.push(`${rel(file)} → ${target}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('в src нет источников неповторяемости', () => {
  const bad = files.filter((f) => /Math\.random|Date\.now|new Date|performance\.now|process\./.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map(rel), []);
});
