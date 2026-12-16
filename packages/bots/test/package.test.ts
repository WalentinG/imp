// Где живут боты: свод «Соперники», Ъ1.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = (dir: string): string[] => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f));
const imports = (file: string): string[] => [...readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/g)].map(([, spec]) => spec!);

test('Ъ1: бот видит правила через открытый API, content, board и api.ts модулей', () => {
  const open = /^@imp\/rules(\/content|\/board|\/modules\/[a-z]+)?$/;
  const src = join(root, 'src');
  const inside = (file: string, spec: string): boolean => spec.startsWith('.') && !relative(src, resolve(dirname(file), spec)).startsWith('..');
  const bad = files(src).flatMap((file) => imports(file).filter((spec) => !open.test(spec) && !inside(file, spec)).map((spec) => `${relative(src, file)} → ${spec}`));
  assert.deepEqual(bad, []);
  // И сам пакет правил внутренностей не отдаёт.
  const { exports } = JSON.parse(readFileSync(join(root, '../rules/package.json'), 'utf8')) as { exports: Record<string, string> };
  assert.deepEqual(exports, { '.': './src/index.ts', './content': './src/content/index.ts', './board': './src/board/index.ts', './modules/*': './src/modules/*/api.ts' });
});

test('Ъ1: правила о ботах не знают', () => {
  const rules = join(root, '../rules');
  assert.deepEqual(files(join(rules, 'src')).filter((f) => imports(f).some((spec) => spec.includes('bots'))), []);
  assert.ok(!readFileSync(join(rules, 'package.json'), 'utf8').includes('@imp/bots'));
});

test('Ъ2: в коде бота нет случайности и часов', () => {
  const bad = files(join(root, 'src')).filter((f) => /Math\.random|\bDate\b|performance\.|process\./.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
