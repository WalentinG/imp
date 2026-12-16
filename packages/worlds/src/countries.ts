// Ь8–Ь12: шесть держав и шесть малых стран — сколько у кого областей, где столица, какая земля.
import { coastOf, spread } from './centers.ts';
import { ALL, NEIGHBORS, Refusal, type CellId, type Cells } from './field.ts';
import { MINORS, POWERS } from './names.ts';
import { randomOf, shuffled, type Random } from './random.ts';
import { split } from './split.ts';

/** Ь4: 24 области у держав и 27 у малых стран (Ь12). */
export const PROVINCES = 51;
/** На столько клеток площадь страны может отойти от нужной. */
const MISS = 2;
/** Сколько раз страны расставляются заново, прежде чем миру отказать. */
const TRIES = 8;

export interface Country {
  readonly name: string;
  readonly power: boolean;
  readonly capital: CellId;
  readonly cells: Cells;
  /** Сколько областей. */
  readonly provinces: number;
}

/** Ь12: у державы 3–5, вместе 24: у скольких пять, у стольких же три. */
function powerProvinces(random: Random): number[] {
  const pairs = Math.floor(random() * 4);
  return shuffled(random, [0, 1, 2, 3, 4, 5].map((i) => (i < pairs ? 3 : i < 2 * pairs ? 5 : 4)));
}

/** Ь12: у малой страны 4–5, вместе 27. */
const minorProvinces = (random: Random): number[] => shuffled(random, [4, 4, 4, 5, 5, 5]);

export function makeCountries(world: number, land: Cells): Country[] {
  for (let attempt = 1; ; attempt++)
    try {
      return settle(randomOf(world, `countries ${attempt}`), land);
    } catch (error) {
      if (!(error instanceof Refusal) || attempt === TRIES) throw error;
    }
}

function settle(random: Random, land: Cells): Country[] {
  const powers = Object.keys(POWERS);
  const minors = Object.keys(MINORS);
  // Ь9: расстояние — шаги по карте напрямик, а не по суше: столицы на двух берегах залива — соседи.
  const map = new Set(ALL);
  const seats = shuffled(random, spread(random, map, coastOf(land), powers.length));
  const capitals = [...seats, ...spread(random, map, [...land], minors.length, seats)];
  const provinces = [...powerProvinces(random), ...minorProvinces(random)];
  // Ь11, Ь12: площадь держав равная, от числа областей не зависит; малой стране — по её областям.
  const areas = provinces.map((n, i) => (land.size * (i < powers.length ? 4 : n)) / PROVINCES);
  // Неровная цена шага делает границы извилистыми, а площадь — точнее.
  const bumps = new Map([...land].map((id) => [id, 0.6 + 0.8 * random()]));
  const lands = split(land, capitals, areas, (id) => bumps.get(id) ?? 1);
  return [...powers, ...minors].map((name, i) => {
    const country = { name, power: i < powers.length, capital: capitals[i]!, cells: lands[i]!, provinces: provinces[i]! };
    if (Math.abs(country.cells.size - areas[i]!) > MISS) throw new Refusal(`${name}: ${country.cells.size} клеток, а нужно ${Math.round(areas[i]!)}`);
    if (country.power && NEIGHBORS[country.capital]!.some((n) => land.has(n) && !country.cells.has(n))) throw new Refusal(`${name}: рядом со столицей чужая земля`);
    return country;
  });
}
