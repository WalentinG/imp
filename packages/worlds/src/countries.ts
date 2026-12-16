// Ь8–Ь12, Ь42: шесть держав и шесть малых стран — сколько у кого областей, кто на острове, где столица, какая земля.
import { coastOf, spread } from './centers.ts';
import { ALL, NEIGHBORS, Refusal, type CellId, type Cells } from './field.ts';
import { LAND, makeLand } from './land.ts';
import { MINORS, POWERS } from './names.ts';
import { pick, randomOf, shuffled, type Random } from './random.ts';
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

/** Ь42: на этой доле карт остров с Англией делит одна малая страна. */
const SHARED = 1 / 3;
const ISLANDER = 'england';

/** Что решено до суши: у кого сколько областей и кто живёт на острове. */
interface Plan extends Pick<Country, 'name' | 'power' | 'provinces'> {
  readonly island: boolean;
  /** Ь11, Ь12: доля земли в средних областях: держава — всегда четыре, малая страна — сколько у неё областей. */
  readonly share: number;
}

function makePlan(random: Random): Plan[] {
  const guest = random() < SHARED ? pick(random, Object.keys(MINORS)) : null;
  const powers = powerProvinces(random);
  const minors = minorProvinces(random);
  return [
    ...Object.keys(POWERS).map((name, i) => ({ name, power: true, provinces: powers[i]!, share: 4, island: name === ISLANDER })),
    ...Object.keys(MINORS).map((name, i) => ({ name, power: false, provinces: minors[i]!, share: minors[i]!, island: name === guest })),
  ];
}

const shares = (plans: readonly Plan[]): number => plans.reduce((sum, { share }) => sum + share, 0);

/** Вся суша мира и страны на ней: сперва державы, потом малые страны. */
export function makeCountries(world: number): { land: Cells; countries: Country[] } {
  const plans = makePlan(randomOf(world, 'plan'));
  const { island, mainland } = makeLand(randomOf(world, 'land'), Math.round((LAND * shares(plans.filter((p) => p.island))) / PROVINCES));
  for (let attempt = 1; ; attempt++)
    try {
      return { land: new Set([...island, ...mainland]), countries: settle(randomOf(world, `countries ${attempt}`), plans, island, mainland) };
    } catch (error) {
      if (!(error instanceof Refusal) || attempt === TRIES) throw error;
    }
}

function settle(random: Random, plans: readonly Plan[], island: Cells, mainland: Cells): Country[] {
  // Ь9: расстояние — шаги по карте напрямик, а не по суше: столицы на двух берегах залива — соседи.
  const map = new Set(ALL);
  const groundOf = (plan: Plan): Cells => (plan.island ? island : mainland);
  // Места держав на материке раздаются случайно, Англия — первая и всегда на острове.
  const powers = [...plans.filter((p) => p.power && p.island), ...shuffled(random, plans.filter((p) => p.power && !p.island))];
  const minors = plans.filter((p) => !p.power);
  const seats = spread(random, map, powers.map((p) => coastOf(groundOf(p))));
  const centers = spread(random, map, minors.map((p) => [...groundOf(p)]), seats);
  const capitals = new Map([...powers, ...minors].map((plan, i) => [plan, [...seats, ...centers][i]!]));
  const lands = new Map([island, mainland].flatMap((ground) => {
    const here = plans.filter((p) => groundOf(p) === ground);
    const areas = here.map(({ share }) => (ground.size * share) / shares(here));
    // Неровная цена шага делает границы извилистыми, а площадь — точнее.
    const bumps = new Map([...ground].map((id) => [id, 0.6 + 0.8 * random()]));
    const parts = split(ground, here.map((p) => capitals.get(p)!), areas, (id) => bumps.get(id) ?? 1);
    return here.map((plan, i) => {
      if (Math.abs(parts[i]!.size - areas[i]!) > MISS) throw new Refusal(`${plan.name}: ${parts[i]!.size} клеток, а нужно ${Math.round(areas[i]!)}`);
      return [plan, parts[i]!] as const;
    });
  }));
  return plans.map((plan) => {
    const { name, power, provinces } = plan;
    const [capital, cells] = [capitals.get(plan)!, lands.get(plan)!];
    if (power && NEIGHBORS[capital]!.some((n) => groundOf(plan).has(n) && !cells.has(n))) throw new Refusal(`${name}: рядом со столицей чужая земля`);
    return { name, power, capital, cells, provinces };
  });
}
