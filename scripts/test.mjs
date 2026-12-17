// npm test — все пакеты; npm run test:changed — только изменённые против origin/main и те, кто от них зависит.
// Пакеты идут разом, по одному на ядро; вывод пакета виден, только если он упал.
import { execSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const read = (dir) => JSON.parse(readFileSync(`packages/${dir}/package.json`, 'utf8'));
const dirs = readdirSync('packages').filter((dir) => existsSync(`packages/${dir}/package.json`) && read(dir).scripts?.test);
const nameOf = Object.fromEntries(dirs.map((dir) => [dir, read(dir).name]));
const needs = (dir) => Object.keys({ ...read(dir).dependencies, ...read(dir).devDependencies });
/** Пакет и все, кто от него зависит, прямо или через других. */
function withDependents(start) {
  const all = new Set(start);
  for (const dir of all) for (const other of dirs) if (needs(other).includes(nameOf[dir])) all.add(other);
  return all;
}

function changed() {
  // -z: пути как есть — иначе русские имена и имена с пробелами git берёт в кавычки.
  const git = (command) => execSync(`git ${command}`, { encoding: 'utf8' }).split('\0').filter(Boolean);
  const files = [...git('diff -z --name-only origin/main...HEAD'), ...git('status -z --no-renames --porcelain').map((line) => line.slice(3))];
  const outside = files.filter((file) => !file.startsWith('packages/') && !file.startsWith('docs/') && !file.endsWith('.md'));
  if (outside.length) return new Set(dirs); // корень, scripts, .github: проверяем всё
  return withDependents(dirs.filter((dir) => files.some((file) => file.startsWith(`packages/${dir}/`) && !file.endsWith('.md'))));
}

const run = (dir) => new Promise((done) => {
  const started = Date.now();
  const child = spawn('npm', ['test', '-w', nameOf[dir]], { stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  child.on('close', (code) => {
    console.log(`${code ? 'УПАЛ' : 'ok  '} ${dir} ${Math.round((Date.now() - started) / 1000)} с`);
    done({ dir, code, output });
  });
});

const only = process.argv[2] === 'changed' ? changed() : new Set(dirs);
// Долгие — первыми: так ядра заняты ровнее.
const LONG = ['worlds', 'bots', 'app', 'atlas', 'rules'];
const queue = [...LONG, ...dirs.filter((dir) => !LONG.includes(dir))].filter((dir) => only.has(dir));
if (!queue.length) console.log('Код пакетов не менялся: проверять нечего.');
else console.log(`Проверяю: ${queue.join(', ')}`);
const results = [];
await Promise.all(Array.from({ length: Math.min(availableParallelism(), queue.length) }, async () => {
  while (queue.length) results.push(await run(queue.shift()));
}));
const failed = results.filter(({ code }) => code);
for (const { dir, output } of failed) console.log(`\n===== ${dir} =====\n${output}`);
process.exit(failed.length ? 1 : 0);
