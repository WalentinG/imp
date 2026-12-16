// Журналы партий не меняются побайтно, пока правила не правили: хеши в test/journals.json, обновление — npm run journals:update.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HASHES, journalHashes } from './journalHashes.ts';

test('журналы партий совпадают с хешами из journals.json', async () => {
  const saved = JSON.parse(readFileSync(HASHES, 'utf8')) as Record<string, string>;
  const now = await journalHashes();
  assert.deepEqual(Object.keys(now), Object.keys(saved), 'набор журналов изменился — npm run journals:update');
  for (const name of Object.keys(now)) assert.equal(now[name], saved[name], `журнал ${name} изменился: если так и задумано, npm run journals:update`);
});
