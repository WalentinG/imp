// npm run -s show -- 17            мир №17 из @imp/worlds на начало партии → dist/world-17.html
// npm run -s show -- путь/к/сетке.json   любая сетка Grid v1 → dist/<имя>.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { createGame, viewFor, type Grid } from '@imp/rules';
import { makeWorld } from '@imp/worlds';
import { generateWorld, renderPage, setBoard } from '../src/index.ts';

const arg = process.argv[2] ?? '1';
const out = resolve(import.meta.dirname, '../dist');
mkdirSync(out, { recursive: true });

let name: string;
let page: string;
if (/^-?\d+$/.test(arg)) {
  const { grid, options, seed } = makeWorld(Number(arg));
  const world = generateWorld(grid);
  // Карта глазами первой державы: на старте видно всё, кроме неразведанных месторождений.
  setBoard(world, viewFor(createGame(grid, options, seed), options.powers[0]!));
  name = `world-${arg}`;
  page = renderPage(world, `Мир ${arg}`);
} else {
  const grid = JSON.parse(readFileSync(resolve(process.env.INIT_CWD ?? '.', arg), 'utf8')) as Grid;
  name = basename(arg, '.json');
  page = renderPage(generateWorld(grid), name);
}
const file = resolve(out, `${name}.html`);
writeFileSync(file, page);
console.log(file);
