// Донесение об угрозе: слова и что нарисовано под ними. Ответ — устоит ли город — последней фразой. DOM нет.
import type { RegimentKind } from '@imp/rules/content';
import { many } from './countryFacts.ts';
import type { Point } from './forceOrders.ts';
import type { Arrival, City, Threat } from './threats.ts';
import type { Prowler } from './capitalAlarm.ts';
import { fateWord, threatForce } from './threats.ts';
import { powerName } from './words.ts';

export interface Letter {
  readonly head: string;
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  readonly guard: readonly RegimentKind[];
  readonly foes: readonly { readonly foe: string; readonly army: readonly RegimentKind[]; readonly landing: Threat['landing']; readonly fleet?: Pick<Prowler, 'ships' | 'kind'> }[];
  /** По строке на врага, последняя — чем держится город. */
  readonly lines: readonly string[];
  /** Чем кончится удар: красными чернилами, если дело плохо. */
  readonly verdict: string;
  readonly grave: boolean;
  /** О столице: лист красным заголовком. */
  readonly capital: boolean;
}

const troops = (n: number): string => many(n, ['полк', 'полка', 'полков']);
const upTo = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'полка' : 'полков'}`;
/** «Испания — 3 полка у границы и 2 корабля на якоре, на борту до 6 полков.» */
const enemy = ({ foe, army, landing }: Letter['foes'][number]): string =>
  `${powerName(foe)} — ${[army.length > 0 && `${troops(army.length)} у границы`, landing && `${many(landing.ships, ['корабль', 'корабля', 'кораблей'])} на якоре, на борту до ${upTo(landing.room)}`].filter(Boolean).join(' и ')}.`;
const WALLS = ['стен нет', 'частокол', 'каменная стена', 'бастионы'];
const home = (guard: number, fort: number): string => `В городе ${guard ? troops(guard) : 'полков нет'}, ${WALLS[Math.min(3, fort)]}.`;

const VERDICT: Readonly<Record<string, string>> = {
  'Не устоит': 'Если нападут этим ходом, город не удержать.',
  'Может пасть': 'Если нападут этим ходом, город может пасть.',
  Устоит: 'Если нападут этим ходом, город устоит.',
};

const calmWord = 'Войны нет: этим ходом не нападут.';
const group = <T extends Threat | Arrival>(list: readonly T[]): T[][] => [...new Set(list.map((t) => t.province))].map((p) => list.filter((t) => t.province === p));

function danger(all: readonly Threat[], capital: boolean): Letter {
  const { name, town, city, guard } = all[0]!;
  const fate = fateWord(all[0]!);
  return { head: capital ? 'Столица в опасности' : `${name} под угрозой`, name, town, city, guard, foes: all, lines: [...all.map(enemy), home(guard.length, city.fort)], verdict: VERDICT[fate]!, grave: fate !== 'Устоит', capital };
}
function visit(all: readonly Arrival[]): Letter {
  const { name, town, city, guard } = all[0]!;
  const foes = all.map((t) => ({ ...t, landing: null }));
  return { head: `${name}: чужие войска рядом`, name, town, city, guard, foes, lines: [...foes.map(enemy), home(guard.length, city.fort)], verdict: calmWord, grave: false, capital: false };
}

/** Флот у берега столицы без высадки: якорь он ещё не бросил. */
export interface Offshore {
  readonly fleets: readonly Prowler[];
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  readonly guard: readonly RegimentKind[];
}
const offshore = ({ foe, ships }: Prowler): string => `${powerName(foe)} — ${many(ships, ['корабль', 'корабля', 'кораблей'])} в море у столицы.`;

function harbour({ fleets, name, town, city, guard }: Offshore): Letter {
  const foes = fleets.map(({ foe, ships, kind }) => ({ foe, army: [], landing: null, fleet: { ships, kind } }));
  return { head: 'Враг у берегов столицы', name, town, city, guard, foes, lines: [...fleets.map(offshore), home(guard.length, city.fort)], verdict: 'Этим ходом не высадятся: якорь ещё не брошен.', grave: false, capital: true };
}

/** Строка общего листа о границах. */
export interface Row {
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  /** «Испания: у границы 3 полка». */
  readonly note: string;
  readonly fate: string;
  readonly grave: boolean;
}
export interface Roll {
  readonly head: string;
  readonly rows: readonly Row[];
}

/** Столица — всегда своим листом и первой. Остальные области: одна — донесением, несколько — одним листом, строкой на область, опасные сверху. `sea` — флот у столицы. */
export function dispatches(risks: readonly Threat[], came: readonly Arrival[], capital: number | undefined, sea: Offshore | null = null): (Letter | Roll)[] {
  const [dangers, visits] = [group(risks), group(came)];
  const own = dangers.find((all) => all[0]!.province === capital);
  const first = own ? danger(own, true) : sea ? harbour(sea) : null;
  const borders = dangers.filter((all) => all !== own);
  const rest = borders.length + visits.length;
  const rows = [
    ...borders.map((all): Row => ({ ...pick(all[0]!), note: all.map(threatForce).join('; '), fate: fateWord(all[0]!), grave: fateWord(all[0]!) !== 'Устоит' })),
    ...visits.map((all): Row => ({ ...pick(all[0]!), note: all.map((t) => threatForce({ ...t, landing: null })).join('; '), fate: 'Войны нет', grave: false })),
  ].sort((a, b) => Number(b.grave) - Number(a.grave));
  return [...(first ? [first] : []), ...(rest > 1 ? [{ head: borders.length ? 'Границы под угрозой' : 'Чужие войска у границ', rows }] : [...borders.map((all) => danger(all, false)), ...visits.map(visit)])];
}
const pick = ({ name, town, city }: Threat | Arrival): Pick<Row, 'name' | 'town' | 'city'> => ({ name, town, city });
