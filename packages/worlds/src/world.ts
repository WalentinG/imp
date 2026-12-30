// Ь1, Ь2, Ь5, Ь6, Ь25, Ь27: номер мира → сетка, настройки, номер партии и цена старта.
import type { GameOptions, Grid } from '@imp/rules';
import type { Minor } from '@imp/rules/modules/trade';
import { evenAreas } from './areas.ts';
import { evenCells } from './cells.ts';
import { makeCountries } from './countries.ts';
import { gridOf, makeDraft, type Draft } from './draft.ts';
import { Refusal } from './field.ts';
import { baseStart, kitExtras } from './kits.ts';
import { MINORS, POWERS } from './names.ts';
import { FAIR, chooseSeed, type Range } from './ore.ts';
import type { Price } from './price.ts';
import { extraStock } from './stock.ts';
import { makeNewWorld } from './tribes.ts';
import { raiseWalls, sealed } from './walls.ts';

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
  /** Цена старта шести держав по настоящей руде; склад Ь26 и набор Ь38 в неё не входят. */
  readonly powers: Readonly<Record<string, Price>>;
  readonly spread: number;
}

/** Ь25: столько номеров подряд пробуется, прежде чем сдаться. */
const TRIES = 50;

/** П13: зерно столицы за ход — с шестью едами кольца (Ь14) кормит четверых крестьян, две каракки и два полка основы (Ь37). */
const HOME_GRAIN = 2;

/** Ь5, Ь51: спрос малой страны и племени, как на картах тестов правил. */
const BUYS: Minor['buys'] = { cloth: 1, lumber: 1, paper: 1, bronze: 1, castIron: 1 };

/** Ь1, Ь25: мир по номеру, а если он не вышел — по следующему, который вышел. */
export const makeWorld = (world: number): World => next(world, tryWorld);

/** Ь27: нарочно перекошенный мир для турнира: разброс 20–40%, без Ь22, Ь23, доплаты Ь26 и наборов Ь38. Номер не вышел — следующий. */
export const makeSkewed = (world: number): World => next(world, (n) => named(n, skewed));

function next(world: number, make: (n: number) => World): World {
  if (!Number.isSafeInteger(world)) throw new Error(`Номер мира — целое число, а не ${world}`);
  for (let n = world; ; n++)
    try {
      return make(n);
    } catch (error) {
      if (!(error instanceof Refusal) || n - world >= TRIES) throw error;
    }
}

/** Мир ровно с этим номером; не вышел — исключение Refusal с причиной. */
export const tryWorld = (world: number): World => named(world, build);

function named(world: number, make: (n: number) => World): World {
  try {
    return make(world);
  } catch (error) {
    throw error instanceof Refusal ? new Refusal(`Мир ${world}: ${error.message}`) : error;
  }
}

function build(world: number): World {
  const { land, plans, countries, divide } = makeCountries(world);
  const { draft } = evenCells(evenAreas(world, land, plans, countries, divide, makeNewWorld(world)));
  const made = finish(draft, [0, FAIR]);
  return { ...made, options: optionsOf(draft, kitExtras(extraStock(made.report))) };
}

/** Ь27: разброс перекошенного мира. */
const SKEWED: Range = [0.2, 0.4];

function skewed(world: number): World {
  const { land, countries } = makeCountries(world);
  return finish(raiseWalls(makeDraft(world, land, countries, makeNewWorld(world), 0)).draft, SKEWED);
}

/** Из готовой карты — мир с номером партии, при котором разброс лежит в границах. */
function finish(draft: Draft, range: Range): World {
  const shut = draft.nations.find((nation) => sealed(draft, nation));
  if (shut) throw new Refusal(`${shut.name}: горы закрыли страну целиком`);
  const options = optionsOf(draft);
  const { seed, report } = chooseSeed(draft, options, range);
  return { grid: gridOf(draft), options, seed, report: { world: draft.world, ...report } };
}

function optionsOf({ nations, west }: Draft, more: Readonly<Record<string, object>> = {}): GameOptions {
  const owned = (power: boolean): Record<string, { provinces: readonly number[] }> =>
    Object.fromEntries(nations.filter((n) => n.power === power).map(({ name, numbers }) => [name, { provinces: numbers }]));
  const tribes = Object.fromEntries(west.tribes.map(({ name, numbers }) => [name, { provinces: numbers }]));
  const minors: Minor[] = [...Object.keys(MINORS), ...Object.keys(tribes)].map((id) => ({ id, buys: BUYS }));
  return { powers: Object.keys(POWERS), modules: { transport: { homeGrain: HOME_GRAIN }, politics: { powers: owned(true), minors: owned(false), tribes }, trade: { minors }, ...more, stock: { ...baseStart.stock, ...more.stock }, army: { ...baseStart.army, ...more.army } } };
}
