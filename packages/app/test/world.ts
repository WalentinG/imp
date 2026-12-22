// Мир для тестов: считается один раз и лежит в node_modules/.cache; экран считает свой сам, см. `findWorld` в `src/party.ts`.
// Имя записи — отпечаток всего кода worlds и rules: поправили правило — мир считается заново.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { makeWorld, type World } from '@imp/worlds';
import type { Found } from '../src/party.ts';

const CACHE = new URL('../node_modules/.cache/worlds/', import.meta.url);
/** Код, от которого зависит мир: сам генератор и его единственная зависимость. */
const SOURCES = ['../../worlds/src/', '../../rules/src/'].map((path) => new URL(path, import.meta.url));

const print = ((): string => {
  const hash = createHash('sha256').update(process.version);
  for (const dir of SOURCES)
    for (const file of (readdirSync(dir, { recursive: true }) as string[]).filter((name) => name.endsWith('.ts')).sort()) hash.update(`\0${file}\0`).update(readFileSync(new URL(file, dir)));
  return hash.digest('hex').slice(0, 16);
})();

const known = new Map<number, Found>();

/** Мир по номеру, как `findWorld` экрана, но готовый. */
export function findWorld(number: number): Found {
  const ready = known.get(number);
  if (ready) return ready;
  const made = stored(number) ?? store(number, makeWorld(number));
  const found: Found = { number: made.report.world, made };
  known.set(number, found);
  return found;
}

function stored(number: number): World | undefined {
  const file = new URL(`${number}-${print}.bin`, CACHE);
  return existsSync(file) ? (deserialize(readFileSync(file)) as World) : undefined;
}

function store(number: number, made: World): World {
  // Не JSON: он превращает -0 в 0.
  const bytes = serialize(made);
  assert.deepEqual(deserialize(bytes), made, `мир ${number} не переживает запись`);
  mkdirSync(CACHE, { recursive: true });
  for (const old of readdirSync(CACHE)) if (old.startsWith(`${number}-`) && old.endsWith('.bin') && !old.includes(print)) rmSync(new URL(old, CACHE), { force: true });
  // Файлы тестов идут разом: запись появляется сразу целой.
  const draft = new URL(`${number}-${print}.${process.pid}`, CACHE);
  writeFileSync(draft, bytes);
  renameSync(draft, new URL(`${number}-${print}.bin`, CACHE));
  return made;
}
