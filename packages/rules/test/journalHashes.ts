// Хеши журналов партий: test/journals.json. Обновить после осознанной правки правил: npm run journals:update.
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

/** SHA-256 вывода каждого журнала; журналы идут параллельно. */
export async function journalHashes(): Promise<Record<string, string>> {
  const scripts = Object.entries(journalScripts());
  const out = await Promise.all(scripts.map(([, command]) => run(command, { cwd: root, encoding: 'buffer', maxBuffer: 1 << 28 })));
  return Object.fromEntries(scripts.map(([name], i) => [name, createHash('sha256').update(out[i]!.stdout).digest('hex')]));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(HASHES, `${JSON.stringify(await journalHashes(), null, 2)}\n`);
  console.log(`Хеши журналов записаны: ${HASHES.pathname}`);
}
