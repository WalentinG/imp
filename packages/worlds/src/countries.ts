// Ь7–Ь12, Ь42–Ь46: земля и столица каждой страны.
import { coastOf, spread } from './centers.ts';
import { EAST, NEIGHBORS, OLD, Refusal, field, type CellId, type Cells } from './field.ts';
import { LAND, makeLand } from './land.ts';
import { nameSeats } from './neighbours.ts';
import { makePlan, total, type Plan } from './plan.ts';
import { cutPortugal } from './portugal.ts';
import { randomOf, type Random } from './random.ts';
import { roomy } from './shape.ts';
import { split } from './split.ts';

/** На столько клеток площадь страны может отойти от нужной. */
const MISS = 3;
/** Сколько раз страны расставляются заново, прежде чем миру отказать. */
const TRIES = 24;

export interface Country extends Plan {
  readonly capital: CellId;
  readonly cells: Cells;
}
type Land = Pick<Country, 'capital' | 'cells'>;

/** Земля по заданным площадям: столицы, имена и извилины границ те же, меняются только площади. */
export type Divide = (plans: readonly Plan[]) => Country[];

/** Вся суша мира, страны на ней — сперва державы, потом малые страны — и способ поделить ту же сушу заново (Ь22). */
export function makeCountries(world: number): { land: Cells; plans: readonly Plan[]; countries: Country[]; divide: Divide } {
  const plans = makePlan(world);
  const { island, mainland } = makeLand(randomOf(world, 'land'), Math.round((LAND * total(plans.filter((p) => p.island))) / total(plans)));
  for (let attempt = 1; ; attempt++)
    try {
      const divide = settle(randomOf(world, `countries ${attempt}`), plans, island, mainland);
      return { land: new Set([...island, ...mainland]), plans, countries: divide(plans), divide };
    } catch (error) {
      if (!(error instanceof Refusal) || attempt === TRIES) throw error;
    }
}

function settle(random: Random, plans: readonly Plan[], island: Cells, mainland: Cells): Divide {
  // Ь9: расстояние — шаги по карте напрямик, а не по суше: столицы на двух берегах залива — соседи.
  const map = new Set(field(OLD, EAST));
  const there = (power: boolean): string[] => plans.filter((p) => !p.island && p.power === power && p.name !== 'portugal').map((p) => p.name);
  const [powers, minors] = [there(true), there(false)];
  const guests = plans.filter((p) => p.island && !p.power).map((p) => p.name);
  // Португалия места не ищет: сперва она и Испания — одно целое (Ь46).
  const [isle, shore] = [island, mainland].map((ground) => coastOf(ground).filter((id) => roomy(ground, id)));
  const seats = spread(random, map, [isle!, ...powers.map(() => shore!)]);
  const centers = spread(random, map, [...guests.map(() => [...island]), ...minors.map(() => [...mainland])], seats);
  const spots = [...seats.slice(1), ...centers.slice(guests.length)];

  // Неровная цена шага делает границы извилистыми, а площадь — точнее.
  const bumps = new Map([...island, ...mainland].map((id) => [id, 0.6 + 0.8 * random()]));
  const share = (ground: Cells, points: readonly CellId[], wanted: readonly number[]): Set<CellId>[] => {
    const all = wanted.reduce((a, b) => a + b);
    return split(ground, points, wanted.map((n) => (ground.size * n) / all), (id) => bumps.get(id) ?? 1);
  };
  // Имена раздаются по черновым границам, где у всех держав земли поровну.
  const drafts = share(mainland, spots, spots.map((_, i) => (i < powers.length ? 70 : 60)));
  const names = nameSeats(random, drafts, powers, minors, island);
  const land = new Set([...island, ...mainland]);

  return (wanted) => {
    const areas = new Map(wanted.map(({ name, area }) => [name, area]));
    const iberia = areas.get('spain')! + areas.get('portugal')!;
    const lands = new Map<string, Land>();
    const give = (ground: Cells, who: readonly string[], points: readonly CellId[]): void =>
      share(ground, points, who.map((name) => (name === 'spain' ? iberia : areas.get(name)!))).forEach((cells, i) => lands.set(who[i]!, { capital: points[i]!, cells }));
    give(island, ['england', ...guests], [seats[0]!, ...centers.slice(0, guests.length)]);
    give(mainland, names, spots);
    const { capital, cells } = lands.get('spain')!;
    const portugal = cutPortugal(cells, capital, areas.get('portugal')!, mainland);
    lands.set('spain', { capital, cells: portugal.rest }).set('portugal', portugal);
    return wanted.map((plan) => check({ ...plan, capital: lands.get(plan.name)!.capital, cells: lands.get(plan.name)!.cells }, land));
  };
}

function check(country: Country, land: Cells): Country {
  const { name, power, capital, cells, area } = country;
  if (Math.abs(cells.size - area) > MISS) throw new Refusal(`${name}: ${cells.size} клеток, а нужно ${Math.round(area)}`);
  if (power && NEIGHBORS[capital]!.some((n) => land.has(n) && !cells.has(n))) throw new Refusal(`${name}: рядом со столицей чужая земля`);
  if (power && !roomy(cells, capital)) throw new Refusal(`${name}: у столицы нет места лесу и холмам`);
  return country;
}
