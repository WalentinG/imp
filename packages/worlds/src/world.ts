// Ь1, Ь2, Ь5, Ь6, Ь25: номер мира → сетка, настройки, номер партии и цена старта.
import type { GameOptions, Grid } from '@imp/rules';
import type { Minor } from '@imp/rules/modules/trade';
import { evenAreas } from './areas.ts';
import { evenCells } from './cells.ts';
import { makeCountries } from './countries.ts';
import { gridOf, type Draft } from './draft.ts';
import { Refusal } from './field.ts';
import { MINORS, POWERS } from './names.ts';
import { chooseSeed } from './ore.ts';
import type { Price } from './price.ts';
import { extraStock } from './stock.ts';
import { makeNewWorld } from './tribes.ts';
import { sealed } from './walls.ts';

/** Ь2: первые три идут в createGame(grid, options, seed) без правки. */
export interface World {
  readonly grid: Grid;
  readonly options: GameOptions;
  readonly seed: number;
  readonly report: WorldReport;
}

export interface WorldReport {
  /** Ь25: какой номер мира взят; он больше запрошенного, если тот не вышел. */
  readonly world: number;
  /** Цена старта шести держав по настоящей руде; склад Ь26 в неё не входит. */
  readonly powers: Readonly<Record<string, Price>>;
  readonly spread: number;
}

/** Ь25: столько номеров подряд пробуется, прежде чем сдаться. */
const TRIES = 50;

/** Ь5, Ь51: спрос малой страны и племени, как на картах тестов правил. */
const BUYS: Minor['buys'] = { cloth: 1, lumber: 1, paper: 1, bronze: 1, castIron: 1 };

/** Ь1, Ь25: мир по номеру, а если он не вышел — по следующему, который вышел. */
export function makeWorld(world: number): World {
  if (!Number.isSafeInteger(world)) throw new Error(`Номер мира — целое число, а не ${world}`);
  for (let n = world; ; n++)
    try {
      return tryWorld(n);
    } catch (error) {
      if (!(error instanceof Refusal) || n - world >= TRIES) throw error;
    }
}

/** Мир ровно с этим номером; не вышел — исключение Refusal с причиной. */
export function tryWorld(world: number): World {
  try {
    return build(world);
  } catch (error) {
    throw error instanceof Refusal ? new Refusal(`Мир ${world}: ${error.message}`) : error;
  }
}

function build(world: number): World {
  const { land, plans, countries, divide } = makeCountries(world);
  const { draft } = evenCells(evenAreas(world, land, plans, countries, divide, makeNewWorld(world, land)));
  const shut = draft.nations.find((nation) => sealed(draft, nation));
  if (shut) throw new Refusal(`${shut.name}: горы закрыли страну целиком`);
  const { seed, report } = chooseSeed(draft, optionsOf(draft));
  return { grid: gridOf(draft), options: optionsOf(draft, { stock: { extra: extraStock(report) } }), seed, report: { world, ...report } };
}

function optionsOf({ nations, west }: Draft, more: GameOptions['modules'] = {}): GameOptions {
  const owned = (power: boolean): Record<string, { provinces: readonly number[] }> =>
    Object.fromEntries(nations.filter((n) => n.power === power).map(({ name, numbers }) => [name, { provinces: numbers }]));
  const tribes = Object.fromEntries(west.tribes.map(({ name, number }) => [name, { provinces: [number] }]));
  const minors: Minor[] = [...Object.keys(MINORS), ...Object.keys(tribes)].map((id) => ({ id, buys: BUYS }));
  return { powers: Object.keys(POWERS), modules: { politics: { powers: owned(true), minors: owned(false), tribes }, trade: { minors }, ...more } };
}
