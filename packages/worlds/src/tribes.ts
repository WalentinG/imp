// Ь50: материк Нового Света, поделённый на десять племён, у каждого одна область и столица у моря.
import { coastOf, spread } from './centers.ts';
import { H, NEIGHBORS, NEW, Refusal, field, xy, type CellId, type Cells } from './field.ts';
import { MARGIN, grow } from './land.ts';
import { TRIBES } from './names.ts';
import { makeRocks } from './ocean.ts';
import { PROVINCES } from './plan.ts';
import { randomOf, type Random } from './random.ts';
import { split } from './split.ts';
import { layWild, type Wild } from './wild.ts';

/** Клеток в области племени, в среднем. */
const SIZE = 12;
/** На столько клеток область отходит от среднего. */
const MISS = 3;
const TRIES = 24;

export type TribeName = keyof typeof TRIBES;

export interface Tribe {
  readonly name: TribeName;
  readonly number: number;
  readonly capital: CellId;
  readonly cells: Cells;
  /** Скалы посреди океана (Ь52): та же область, но не материк. */
  readonly rocks: readonly CellId[];
}

export interface NewWorld {
  readonly tribes: readonly Tribe[];
  readonly codes: ReadonlyMap<CellId, Wild>;
}

const OPEN = field(MARGIN, NEW).filter((id) => xy(id)[1] >= MARGIN && xy(id)[1] < H - MARGIN);
const NAMES = Object.keys(TRIBES) as TribeName[];

/** Новый Свет мира; `east` — суша Старого Света: океан меряется до неё. */
export function makeNewWorld(world: number, east: Cells): NewWorld {
  for (let attempt = 1; ; attempt++)
    try {
      const lands = settle(randomOf(world, `tribes ${attempt}`));
      const rocks = makeRocks(randomOf(world, `rocks ${attempt}`), NAMES.length, new Set(lands.flatMap(({ cells }) => [...cells])), east);
      const tribes = lands.map((land, i): Tribe => ({ ...land, name: NAMES[i]!, number: PROVINCES + 1 + i, rocks: rocks[i]! }));
      return { tribes, codes: layWild(randomOf(world, 'wild'), tribes) };
    } catch (error) {
      if (!(error instanceof Refusal) || attempt === TRIES) throw error;
    }
}

/** Земли племён с севера на юг. */
function settle(random: Random): Pick<Tribe, 'capital' | 'cells'>[] {
  const center = [(MARGIN + NEW) / 2, H / 2] as const;
  // Материк вытянут вдоль края карты.
  const land = grow(random, new Set(OPEN), SIZE * NAMES.length, 0, center, (dx, dy) => (dx * dx) / 40 + (dy * dy) / 250);
  const coast = coastOf(land);
  const capitals = spread(random, new Set(field(0, NEW)), NAMES.map(() => coast)).sort((a, b) => a - b);
  const bumps = new Map([...land].map((id) => [id, 0.6 + 0.8 * random()]));
  return split(land, capitals, NAMES.map(() => SIZE), (id) => bumps.get(id)!).map((cells, i) => {
    const capital = capitals[i]!;
    if (Math.abs(cells.size - SIZE) > MISS) throw new Refusal(`${NAMES[i]}: ${cells.size} клеток, а нужно ${SIZE}`);
    if (!NEIGHBORS[capital]!.some((id) => cells.has(id) && coast.includes(id))) throw new Refusal(`${NAMES[i]}: рядом со столицей нет своего берега`);
    return { capital, cells };
  });
}
