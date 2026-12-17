// Сто миров подряд, общие для всех тестов, и то, что о мире спрашивают чаще всего. Миры считают несколько процессов, по одному на ядро.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createGame, type Board } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import type { World } from '../src/index.ts';
import type { Tried } from './mapsPart.ts';

export interface Country {
  readonly name: string;
  readonly power: boolean;
  readonly provinces: readonly number[];
  readonly capital: CellId;
  readonly cells: readonly CellId[];
}

export interface Made extends World {
  readonly board: Board;
  /** Державы и малые страны. */
  readonly countries: readonly Country[];
  /** Племена. */
  readonly tribes: readonly Country[];
  /** Суша Старого Света. */
  readonly land: readonly CellId[];
}

type Realms = Record<string, { provinces: number[] }>;
export const politicsOf = (world: World): { powers: Realms; minors: Realms; tribes: Realms } => world.options.modules!.politics as { powers: Realms; minors: Realms; tribes: Realms };

export function made(world: World): Made {
  // Ь2: карту принимает createGame.
  const { board } = createGame(world.grid, world.options, world.seed);
  const { powers, minors, tribes } = politicsOf(world);
  const realmsOf = (realms: Realms): Country[] =>
    Object.entries(realms).map(([name, { provinces }]): Country => ({
      name,
      power: realms === powers,
      provinces,
      capital: board.towns.find((t) => t.capital && provinces.includes(t.province))!.cell,
      cells: provinces.flatMap((p) => board.provinces.get(p)!.cells),
    }));
  const countries = [...realmsOf(powers), ...realmsOf(minors)];
  return { ...world, board, countries, tribes: realmsOf(tribes), land: countries.flatMap(({ cells }) => cells).sort((a, b) => a - b) };
}

const COUNT = 100;
const PARTS = Math.min(availableParallelism(), COUNT);

/** Каждый `PARTS`-й мир, начиная с `from`. Процесс упал — падает и проверка. */
const part = (from: number): Promise<readonly Tried[]> =>
  new Promise((done, fail) => {
    // execArgv — свой: иначе процесс получил бы ключи --test. advanced — чтобы мир дошёл как есть, а не через JSON.
    const child = fork(fileURLToPath(new URL('./mapsPart.ts', import.meta.url)), [from, PARTS, COUNT].map(String), { execArgv: ['--disable-warning=ExperimentalWarning'], serialization: 'advanced' });
    let tried: readonly Tried[] | null = null;
    child.on('message', (message) => (tried = message as readonly Tried[]));
    child.on('error', fail);
    child.on('close', (code) => (code === 0 && tried ? done(tried) : fail(new Error(`Миры с ${from} через ${PARTS}: процесс вышел с кодом ${code}`))));
  });

const tried = (await Promise.all(Array.from({ length: PARTS }, (_, i) => part(i + 1)))).flat().sort(([a], [b]) => a - b);
export const refusals: string[] = tried.flatMap(([, world]) => (typeof world === 'string' ? [world] : []));
export const worlds: Made[] = tried.flatMap(([, world]) => (typeof world === 'string' ? [] : [made(world)]));

/** Одно ли целое эти клетки. */
export function whole(board: Board, cells: readonly CellId[]): boolean {
  const all = new Set(cells);
  const seen = new Set(cells.slice(0, 1));
  for (const id of seen) for (const n of board.cells[id]!.neighbors) if (all.has(n)) seen.add(n);
  return seen.size === all.size;
}
