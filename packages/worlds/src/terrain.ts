// Ь14, Ь15, Ь20: какая местность на какой клетке.
import type { Country } from './countries.ts';
import { NEIGHBORS, Refusal, distances, type CellId, type Cells } from './field.ts';
import { shuffled, type Random } from './random.ts';
import { CODES, drawCounts, type Code, type Counts } from './shares.ts';

/** Ь15: не дальше стольких шагов от столицы — два леса и одни плодородные холмы. */
export const NEAR = 3;
const AT_HAND: readonly Code[] = ['F', 'F', 'h'];
/** Ь20: сколько раз на клетку пробуется обмен, собирающий пятна. */
const SWAPS = 12;

/** Клетки с заранее известной местностью: города, истоки рек и минимум державы. */
function fixedOf(random: Random, { name, power, capital, cells }: Country, counts: Counts, towns: Cells, sources: Cells): Map<CellId, Code> {
  const fixed = new Map<CellId, Code>();
  for (const id of cells) if (towns.has(id)) fixed.set(id, '.');
    else if (sources.has(id)) fixed.set(id, 'M');
  if (!power) return fixed;
  const used = (code: Code): number => [...fixed.values()].filter((c) => c === code).length;
  // Ь14: клетка моря даёт рыбу, остальные пять-шесть — пашня или пастбище, чего осталось больше.
  const ring = NEIGHBORS[capital]!.filter((id) => cells.has(id));
  for (const id of ring) fixed.set(id, counts.g - used('g') > counts.p - used('p') ? 'g' : 'p');
  const near = shuffled(random, [...distances(cells, capital)].filter(([id, steps]) => steps <= NEAR && !fixed.has(id) && id !== capital).map(([id]) => id));
  if (near.length < AT_HAND.length) throw new Refusal(`${name}: у столицы нет места лесу и холмам`);
  AT_HAND.forEach((code, i) => fixed.set(near[i]!, code));
  return fixed;
}

/** Меняет местами пары клеток страны, пока от этого растут пятна. */
export function gather<C extends string>(random: Random, free: readonly CellId[], codes: Map<CellId, C>): void {
  const kin = (id: CellId, code: C, but: CellId): number => NEIGHBORS[id]!.filter((n) => n !== but && codes.get(n) === code).length;
  for (let i = 0; i < free.length * SWAPS; i++) {
    const [a, b] = [free[Math.floor(random() * free.length)]!, free[Math.floor(random() * free.length)]!];
    const [x, y] = [codes.get(a)!, codes.get(b)!];
    if (x === y || kin(a, y, b) + kin(b, x, a) <= kin(a, x, b) + kin(b, y, a)) continue;
    codes.set(a, y).set(b, x);
  }
}

export interface Terrain {
  readonly codes: Map<CellId, Code>;
  /** Клетки, которые дальше не меняются: города, истоки рек, минимум держав (Ь14, Ь15). */
  readonly fixed: Cells;
}

export function layTerrain(random: Random, countries: readonly Country[], towns: Cells, sources: Cells): Terrain {
  const counts = drawCounts(random, new Map(countries.map(({ name, cells }) => [name, cells.size])));
  const codes = new Map<CellId, Code>();
  const kept = new Set<CellId>();
  for (const country of countries) {
    const fixed = fixedOf(random, country, counts.get(country.name)!, towns, sources);
    const rest = { ...counts.get(country.name)! };
    for (const code of fixed.values()) rest[code]--;
    const short = CODES.find((code) => rest[code] < 0);
    if (short) throw new Refusal(`${country.name}: не хватает клеток «${short}»`);
    const free = [...country.cells].filter((id) => !fixed.has(id));
    const bag = shuffled(random, CODES.flatMap((code) => Array.from({ length: rest[code] }, () => code)));
    for (const [id, code] of fixed) {
      codes.set(id, code);
      kept.add(id);
    }
    free.forEach((id, i) => codes.set(id, bag[i]!));
    gather(random, free, codes);
  }
  return { codes, fixed: kept };
}
