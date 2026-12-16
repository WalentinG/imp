// Журналы партий не меняются побайтно, пока правила не правили: хеши в test/journals.json, обновление — npm run journals:update.
// Журнал большой партии сверяет её приёмка (IN_STAGE), чтобы партия игралась один раз; остальные — здесь.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HASHES, IN_STAGE, journalHashes, journalScripts } from './journalHashes.ts';

const saved = JSON.parse(readFileSync(HASHES, 'utf8')) as Record<string, string>;

test('журналы партий совпадают с хешами из journals.json', async () => {
  assert.deepEqual(Object.keys(journalScripts()), Object.keys(saved), 'набор журналов изменился — npm run journals:update');
  const now = await journalHashes(Object.keys(IN_STAGE));
  for (const name of Object.keys(now)) assert.equal(now[name], saved[name], `журнал ${name} изменился: если так и задумано, npm run journals:update`);
});

test('каждый журнал из IN_STAGE сверяет его приёмка', () => {
  for (const [name, file] of Object.entries(IN_STAGE))
    assert.ok(readFileSync(new URL(file, import.meta.url), 'utf8').includes(`sameJournal('${name}'`), `${file} не сверяет ${name}`);
});
