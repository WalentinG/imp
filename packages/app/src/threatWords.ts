// Донесение об угрозе: слова и что нарисовано под ними. Ответ — устоит ли город — последней фразой. DOM нет.
import type { RegimentKind } from '@imp/rules/content';
import { many } from './countryFacts.ts';
import type { Point } from './forceOrders.ts';
import type { Arrival, City, Threat } from './threats.ts';
import { fateWord } from './threats.ts';
import { powerName } from './words.ts';

export interface Letter {
  readonly head: string;
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  readonly guard: readonly RegimentKind[];
  readonly foes: readonly { readonly foe: string; readonly army: readonly RegimentKind[]; readonly landing: Threat['landing'] }[];
  /** По строке на врага, последняя — чем держится город. */
  readonly lines: readonly string[];
  /** Чем кончится удар: красными чернилами, если дело плохо. */
  readonly verdict: string;
  readonly grave: boolean;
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

/** По листу на область, в порядке угроз: ответ — по самому опасному врагу, он первый. Потом — кто подошёл без войны. */
export function lettersOf(danger: readonly Threat[], came: readonly Arrival[]): Letter[] {
  const group = <T extends Threat | Arrival>(list: readonly T[]): T[][] => [...new Set(list.map((t) => t.province))].map((p) => list.filter((t) => t.province === p));
  return [
    ...group(danger).map((all): Letter => {
      const { name, town, city, guard } = all[0]!;
      const fate = fateWord(all[0]!);
      return { head: `${name} под угрозой`, name, town, city, guard, foes: all, lines: [...all.map(enemy), home(guard.length, city.fort)], verdict: VERDICT[fate]!, grave: fate !== 'Устоит' };
    }),
    ...group(came).map((all): Letter => {
      const { name, town, city, guard } = all[0]!;
      const foes = all.map((t) => ({ ...t, landing: null }));
      return { head: `${name}: чужие войска рядом`, name, town, city, guard, foes, lines: [...foes.map(enemy), home(guard.length, city.fort)], verdict: 'Войны нет: этим ходом не нападут.', grave: false };
    }),
  ];
}
