// Хеши журналов партий: test/journals.json. Обновить после осознанной правки правил: npm run journals:update.
import assert from 'node:assert/strict';
import { exec } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(exec);
const root = new URL('..', import.meta.url);
export const HASHES = new URL('test/journals.json', root);

/** Скрипты `journal` и `journal:*` из package.json: имя → команда. */
export function journalScripts(): Record<string, string> {
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as { scripts: Record<string, string> };
  return Object.fromEntries(Object.entries(scripts).filter(([name]) => /^journal(:|$)/.test(name)));
}

/** Журналы, которые сверяет приёмка той же партии, чтобы не играть партию дважды: имя → файл приёмки. */
export const IN_STAGE: Readonly<Record<string, string>> = {
  'journal:scholars': 'stage5b.test.ts',
  'journal:diplomat': 'stage6b.test.ts',
  'journal:war': 'stage7c.test.ts',
  'journal:treaties': 'stage7zh.test.ts',
  'journal:sea': 'stage8g.test.ts',
};

const sha = (text: string | Buffer): string => createHash('sha256').update(text).digest('hex');

/** Приёмка сверяет журнал своей партии: `text` — то, что скрипт журнала отдаёт в `console.log`. */
export function sameJournal(name: keyof typeof IN_STAGE, text: string): void {
  const saved = (JSON.parse(readFileSync(HASHES, 'utf8')) as Record<string, string>)[name];
  assert.equal(sha(`${text}\n`), saved, `журнал ${name} изменился: если так и задумано, npm run journals:update`);
}

/** SHA-256 вывода каждого журнала, кроме `skip`; журналы идут параллельно. */
export async function journalHashes(skip: readonly string[] = []): Promise<Record<string, string>> {
  const scripts = Object.entries(journalScripts()).filter(([name]) => !skip.includes(name));
  const out = await Promise.all(scripts.map(([, command]) => run(command, { cwd: root, encoding: 'buffer', maxBuffer: 1 << 28 })));
  return Object.fromEntries(scripts.map(([name], i) => [name, sha(out[i]!.stdout)]));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(HASHES, `${JSON.stringify(await journalHashes(), null, 2)}\n`);
  console.log(`Хеши журналов записаны: ${HASHES.pathname}`);
}
