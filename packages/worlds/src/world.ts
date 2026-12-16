// Ь1–Ь6: номер мира → сетка, настройки, номер партии и цена старта.
import type { GameOptions, Grid } from '@imp/rules';
import { buildBoard } from '@imp/rules/board';
import type { Minor } from '@imp/rules/modules/trade';
import { makeCountries, type Country } from './countries.ts';
import { ALL, H, NEIGHBORS, Refusal, W, xy, type CellId } from './field.ts';
import { MINORS, POWERS } from './names.ts';
import { priceStart, type Report } from './price.ts';
import { makeProvinces, type Province } from './provinces.ts';
import { randomOf } from './random.ts';
import { makeRivers } from './rivers.ts';
import { layTerrain } from './terrain.ts';

/** Ь2: первые три идут в createGame(grid, options, seed) без правки, `report` — цена старта шести держав. */
export interface World {
  readonly grid: Grid;
  readonly options: GameOptions;
  readonly seed: number;
  readonly report: Report;
}

/** Ь36: знак номера области. */
const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Ь5: спрос малой страны, как на картах тестов правил. */
const BUYS: Minor['buys'] = { cloth: 1, lumber: 1, paper: 1, bronze: 1, castIron: 1 };

interface Realm extends Country {
  /** Номера областей по порядку; первая — со столицей. */
  readonly numbers: readonly number[];
  readonly parts: readonly Province[];
}

const rows = (sign: (id: CellId) => string): string[] => Array.from({ length: H }, (_, y) => ALL.slice(y * W, (y + 1) * W).map(sign).join(''));

/** Ь1: мир по номеру. Не вышло — исключение Refusal с причиной. */
export function makeWorld(world: number): World {
  if (!Number.isSafeInteger(world)) throw new Error(`Номер мира — целое число, а не ${world}`);
  try {
    return build(world);
  } catch (error) {
    throw error instanceof Refusal ? new Refusal(`Мир ${world}: ${error.message}`) : error;
  }
}

function build(world: number): World {
  const { land, countries } = makeCountries(world);
  let last = 0;
  const realms = countries.map((country): Realm => {
    const parts = makeProvinces(randomOf(world, country.name), country);
    return { ...country, parts, numbers: parts.map(() => ++last) };
  });
  const numberOf = new Map(realms.flatMap(({ parts, numbers }) => parts.flatMap(({ cells }, i) => [...cells].map((id) => [id, numbers[i]!] as const))));
  const towns = new Set(realms.flatMap(({ parts }) => parts.map(({ town }) => town)));
  const capitals = realms.map(({ capital }) => capital);
  const rivers = makeRivers(randomOf(world, 'rivers'), land, towns, new Set(capitals.flatMap((id) => NEIGHBORS[id]!)));
  const terrain = layTerrain(randomOf(world, 'terrain'), countries, towns, new Set(rivers.map(([source]) => source!)));
  const grid: Grid = {
    version: 1,
    layout: 'staggered',
    w: W,
    h: H,
    seed: world,
    cells: rows((id) => terrain.get(id) ?? '~'),
    provinces: rows((id) => SIGNS[numberOf.get(id) ?? 0]!),
    towns: realms.flatMap(({ name, parts, numbers }) =>
      parts.map(({ town }, i) => ({ x: xy(town)[0], y: xy(town)[1], type: i ? 'town' as const : 'capital' as const, name: (POWERS[name] ?? MINORS[name])![i]!, province: numbers[i]! }))),
    rivers: rivers.map((river) => river.map(xy)),
  };
  const owned = (power: boolean): Record<string, { provinces: readonly number[] }> =>
    Object.fromEntries(realms.filter((r) => r.power === power).map(({ name, numbers }) => [name, { provinces: numbers }]));
  const minors: Minor[] = Object.keys(MINORS).map((id) => ({ id, buys: BUYS }));
  return {
    grid,
    options: { powers: Object.keys(POWERS), modules: { politics: { powers: owned(true), minors: owned(false) }, trade: { minors } } },
    seed: world,
    report: priceStart(buildBoard(grid), realms.map(({ name, power, numbers, capital }) => ({ name, power, provinces: numbers, capital }))),
  };
}
