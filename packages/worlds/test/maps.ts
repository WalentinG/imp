// Сто миров подряд, общие для всех тестов, и то, что о мире спрашивают чаще всего.
import { createGame, type Board } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { Refusal, type World } from '../src/index.ts';
import { tryWorld } from '../src/world.ts';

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
  /** Племена: `cells` — вся область вместе со скалами. */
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

export const refusals: string[] = [];
export const worlds: Made[] = [];
for (let n = 1; n <= 100; n++)
  try {
    worlds.push(made(tryWorld(n)));
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    refusals.push(error.message);
  }

/** Одно ли целое эти клетки. */
export function whole(board: Board, cells: readonly CellId[]): boolean {
  const all = new Set(cells);
  const seen = new Set(cells.slice(0, 1));
  for (const id of seen) for (const n of board.cells[id]!.neighbors) if (all.has(n)) seen.add(n);
  return seen.size === all.size;
}
