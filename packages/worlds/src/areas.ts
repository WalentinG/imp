// Ь22: площадь переходит от самой дорогой державы к самой дешёвой, и карта делится заново.
import type { Country, Divide } from './countries.ts';
import { makeDraft, ranked } from './draft.ts';
import { Refusal, type Cells } from './field.ts';
import type { Plan } from './plan.ts';
import type { NewWorld } from './tribes.ts';
import { raiseWalls, type Walled } from './walls.ts';

const ROUNDS = 10;
/** От таблицы Ь43 площадь отходит не больше чем на эту долю. */
export const STRAY = 0.1;
/** Ниже такого разброса делить заново незачем. */
export const EVEN = 0.05;
/** Сколько клеток переходит за раз. */
const STEP = 2;
/** Ь42: остров Англии не меняется. */
const FIXED = 'england';

interface Shift {
  readonly poor: string;
  readonly plans: Plan[];
}

/** Следующие площади; null — двигать некуда. Сумма прежняя, поэтому остров и малые страны остаются как были. `stuck` — кому расти некуда. */
function shift(plans: readonly Plan[], table: ReadonlyMap<string, number>, order: readonly string[], stuck: ReadonlySet<string>): Shift | null {
  const areaOf = new Map(plans.map(({ name, area }) => [name, area]));
  const fits = (name: string, by: number): boolean => name !== FIXED && Math.abs(areaOf.get(name)! + by - table.get(name)!) <= STRAY * table.get(name)!;
  const poor = order.find((name) => !stuck.has(name) && fits(name, STEP));
  const rich = [...order].reverse().find((name) => fits(name, -STEP));
  if (!poor || !rich || order.indexOf(poor) >= order.indexOf(rich)) return null;
  return { poor, plans: plans.map((plan) => ({ ...plan, area: plan.area + (plan.name === poor ? STEP : 0) - (plan.name === rich ? STEP : 0) })) };
}

/** Самая ровная из карт, что вышли за десять переделов; местность каждый раз новая, горы на границах (Ь48) тоже. */
export function evenAreas(world: number, land: Cells, plans: readonly Plan[], countries: readonly Country[], divide: Divide, west: NewWorld): Walled {
  const table = new Map(plans.map(({ name, area }) => [name, area]));
  const strays = ({ name, power, cells }: Country): boolean => power && Math.abs(cells.size - table.get(name)!) > STRAY * table.get(name)!;
  const stuck = new Set<string>();
  let now = raiseWalls(makeDraft(world, land, countries, west, 0));
  let best = now;
  let areas = plans;
  for (let round = 1; round <= ROUNDS && best.report.spread > EVEN; round++) {
    const next = shift(areas, table, ranked(now.report), stuck);
    if (!next) break;
    try {
      const divided = divide(next.plans);
      now = raiseWalls(makeDraft(world, land, divided, west, round));
      areas = next.plans;
      if (now.report.spread < best.report.spread && !divided.some(strays)) best = now;
    } catch (error) {
      // С такими площадями карта не делится: землю получит кто-то другой.
      if (!(error instanceof Refusal)) throw error;
      stuck.add(next.poor);
    }
  }
  return best;
}
