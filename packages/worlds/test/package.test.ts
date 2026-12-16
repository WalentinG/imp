// Где живёт генератор: свод «Честная карта», раздел 6.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const files = (dir: string): string[] => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f));
const imports = (file: string): string[] => [...readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/g)].map(([, spec]) => spec!);

test('Ь33: пакет видит правила только через открытый API, content, board и api.ts модулей', () => {
  const open = /^@imp\/rules(\/content|\/board|\/modules\/[a-z]+)?$/;
  const inside = (file: string, spec: string): boolean => spec.startsWith('.') && !relative(src, resolve(dirname(file), spec)).startsWith('..');
  const bad = files(src).flatMap((file) => imports(file).filter((spec) => !open.test(spec) && !inside(file, spec)).map((spec) => `${relative(src, file)} → ${spec}`));
  assert.deepEqual(bad, []);
});

test('Ь34: ни правила, ни src ботов о пакете не знают', () => {
  const others = [join(root, '../rules/src'), join(root, '../bots/src')];
  assert.deepEqual(others.flatMap(files).filter((f) => imports(f).some((spec) => /worlds/.test(spec))), []);
  assert.ok(!readFileSync(join(root, '../rules/package.json'), 'utf8').includes('@imp/worlds'));
});

test('Ь35: в коде нет часов и чужой случайности', () => {
  const bad = files(src).filter((f) => /Math\.random|\bcrypto\b|\bDate\b|performance\.|process\./.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
