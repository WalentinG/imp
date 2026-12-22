// Файлы тестов в одном процессе: node together.mjs <часть>/<частей> <файлы>.
// Не --experimental-test-isolation=none: там файл, упавший при загрузке после первого test(), молча теряет остальные тесты.
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const [share, ...files] = process.argv.slice(2);
const [part, parts] = share.split('/').map(Number);
for (const file of files.filter((_, i) => i % parts === part - 1))
  await import(pathToFileURL(file).href).catch((error) => test(`${file} загружается`, () => { throw error; }));
