// Ь50: острова Нового Света, поделённые на десять племён; у каждого пять областей и столица у моря.
import { coastOf, spread } from './centers.ts';
import { NEIGHBORS, NEW, Refusal, field, type CellId, type Cells } from './field.ts';
import { AREA, makeIslands, type Island } from './islands.ts';
import { TRIBES } from './names.ts';
import { PROVINCES } from './plan.ts';
import { makeProvinces, type Province } from './provinces.ts';
import { randomOf, type Random } from './random.ts';
import { split } from './split.ts';
import { layWild, type Wild } from './wild.ts';

/** Областей у племени. */
export const PARTS = 5;
/** На столько клеток земля племени отходит от среднего. */
const MISS = 4;
const TRIES = 24;

export type TribeName = keyof typeof TRIBES;

export interface Tribe {
  readonly name: TribeName;
  /** Номера областей по порядку; первая — со столицей. */
  readonly numbers: readonly number[];
  readonly parts: readonly Province[];
  readonly capital: CellId;
  readonly cells: Cells;
}

export interface NewWorld {
  readonly tribes: readonly Tribe[];
  readonly codes: ReadonlyMap<CellId, Wild>;
}

const NAMES = Object.keys(TRIBES) as TribeName[];

export function makeNewWorld(world: number): NewWorld {
  for (let attempt = 1; ; attempt++)
    try {
      const random = randomOf(world, `tribes ${attempt}`);
      // Имена — с севера на юг: северным достаётся тундра.
      const lands = makeIslands(random).flatMap((island) => settle(random, island)).sort((a, b) => a.capital - b.capital);
      const tribes = lands.map((land, i): Tribe => {
        const name = NAMES[i]!;
        const parts = makeProvinces(random, { ...land, name, provinces: PARTS });
        return { ...land, name, parts, numbers: parts.map((_, j) => PROVINCES + 1 + i * PARTS + j) };
      });
      return { tribes, codes: layWild(randomOf(world, 'wild'), tribes) };
    } catch (error) {
      if (!(error instanceof Refusal) || attempt === TRIES) throw error;
    }
}

/** Земли племён одного острова. */
function settle(random: Random, { cells: land, tribes }: Island): Pick<Tribe, 'capital' | 'cells'>[] {
  const coast = coastOf(land);
  const capitals = spread(random, new Set(field(0, NEW)), Array.from({ length: tribes }, () => coast));
  const bumps = new Map([...land].map((id) => [id, 0.6 + 0.8 * random()]));
  return split(land, capitals, capitals.map(() => AREA), (id) => bumps.get(id)!).map((cells, i) => {
    const capital = capitals[i]!;
    if (Math.abs(cells.size - AREA) > MISS) throw new Refusal(`племя: ${cells.size} клеток, а нужно ${AREA}`);
    if (!NEIGHBORS[capital]!.some((id) => cells.has(id) && coast.includes(id))) throw new Refusal('племя: рядом со столицей нет своего берега');
    return { capital, cells };
  });
}
