// Черновик мира: карта, на которой отбраковка (Ь22–Ь24, Ь48) ещё двигает границы и местность.
import type { Grid } from '@imp/rules';
import { buildBoard, type Board } from '@imp/rules/board';
import type { Country } from './countries.ts';
import { ALL, H, NEIGHBORS, W, xy, type CellId, type Cells } from './field.ts';
import { MINORS, POWERS } from './names.ts';
import { priceStart, type Ore, type Realm, type Report } from './price.ts';
import { makeProvinces, type Province } from './provinces.ts';
import { randomOf } from './random.ts';
import { makeRivers } from './rivers.ts';
import { layTerrain, type Terrain } from './terrain.ts';

export interface Nation extends Country {
  /** Номера областей по порядку; первая — со столицей. */
  readonly numbers: readonly number[];
  readonly parts: readonly Province[];
}

export interface Draft extends Terrain {
  readonly world: number;
  readonly nations: readonly Nation[];
  readonly rivers: readonly (readonly CellId[])[];
}

/** Области, города, реки и местность на готовых границах стран; `round` — который это передел (Ь22). */
export function makeDraft(world: number, land: Cells, countries: readonly Country[], round: number): Draft {
  let last = 0;
  const nations = countries.map((country): Nation => {
    const parts = makeProvinces(randomOf(world, country.name), country);
    return { ...country, parts, numbers: parts.map(() => ++last) };
  });
  const towns = new Set(nations.flatMap(({ parts }) => parts.map(({ town }) => town)));
  const rivers = makeRivers(randomOf(world, 'rivers'), land, towns, new Set(nations.flatMap(({ capital }) => NEIGHBORS[capital]!)));
  return { world, nations, rivers, ...layTerrain(randomOf(world, `terrain ${round}`), countries, towns, new Set(rivers.map(([source]) => source!))) };
}

/** Ь36: знак номера области. */
const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const rows = (sign: (id: CellId) => string): string[] => Array.from({ length: H }, (_, y) => ALL.slice(y * W, (y + 1) * W).map(sign).join(''));

/** Ь3, Ь4: сетка для правил. */
export function gridOf({ world, nations, rivers, codes }: Draft): Grid {
  const numberOf = new Map(nations.flatMap(({ parts, numbers }) => parts.flatMap(({ cells }, i) => [...cells].map((id) => [id, numbers[i]!] as const))));
  return {
    version: 1,
    layout: 'staggered',
    w: W,
    h: H,
    seed: world,
    cells: rows((id) => codes.get(id) ?? '~'),
    provinces: rows((id) => SIGNS[numberOf.get(id) ?? 0]!),
    towns: nations.flatMap(({ name, parts, numbers }) =>
      parts.map(({ town }, i) => ({ x: xy(town)[0], y: xy(town)[1], type: i ? 'town' as const : 'capital' as const, name: (POWERS[name] ?? MINORS[name])![i]!, province: numbers[i]! }))),
    rivers: rivers.map((river) => river.map(xy)),
  };
}

export const boardOf = (draft: Draft): Board => buildBoard(gridOf(draft));
export const realmsOf = ({ nations }: Draft): Realm[] => nations.map(({ name, power, numbers, capital }) => ({ name, power, provinces: numbers, capital }));
export const priceOf = (draft: Draft, ore?: Ore): Report => priceStart(boardOf(draft), realmsOf(draft), ore);

/** Державы от самой дешёвой к самой дорогой. */
export const ranked = ({ powers }: Report): string[] => Object.keys(powers).sort((a, b) => powers[a]!.total - powers[b]!.total);
