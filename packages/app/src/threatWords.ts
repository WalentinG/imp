// Письмо коменданта об угрозе: слова и что нарисовано под ними. Ответ — устоит ли город — в самом письме, одной фразой. DOM нет.
import type { RegimentKind } from '@imp/rules/content';
import type { Point } from './forceOrders.ts';
import type { Arrival, City, Threat } from './threats.ts';
import { fateWord } from './threats.ts';
import { powerName } from './words.ts';

export interface Letter {
  readonly name: string;
  readonly town: Point | undefined;
  readonly city: City;
  readonly guard: readonly RegimentKind[];
  readonly foes: readonly { readonly foe: string; readonly army: readonly RegimentKind[]; readonly landing: Threat['landing'] }[];
  readonly text: string;
  /** Чем кончится удар: эту фразу комендант пишет красными чернилами, если дело плохо. */
  readonly verdict: string;
  readonly grave: boolean;
}

const COUNT = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать'];
const UP_TO = ['', 'одного', 'двух', 'трёх', 'четырёх', 'пяти', 'шести', 'семи', 'восьми', 'девяти', 'десяти', 'одиннадцати', 'двенадцати'];
const count = (n: number): string => COUNT[n] ?? String(n);
const upTo = (n: number): string => `${UP_TO[n] ?? n} ${n % 10 === 1 && n % 100 !== 11 ? 'полка' : 'полков'}`;
/** «полки Голландии»; имя державы в родительном: все шесть кончаются на «-ия». */
export const ofPower = (id: string): string => powerName(id).replace(/ия$/, 'ии');

const atBorder = (foe: string, n: number): string => (n === 1 ? `у самой границы стоит полк ${ofPower(foe)}` : `у самой границы стоят полки ${ofPower(foe)}, числом ${count(n)}`);
/** Второй враг у той же границы. */
const beside = (foe: string, n: number): string => (n === 1 ? `там же полк ${ofPower(foe)}` : `там же полки ${ofPower(foe)}, числом ${count(n)}`);
const atSea = (foe: string, ships: number, room: number): string =>
  `${ships === 1 ? `у берега бросил якорь корабль ${ofPower(foe)}` : `у берега бросили якорь корабли ${ofPower(foe)}, числом ${count(ships)}`}; войска на ${ships === 1 ? 'нём' : 'них'} может быть до ${upTo(room)}`;
const WALLS = ['', 'за частоколом', 'за каменной стеной', 'за бастионами'];
const ALONE = ['и стен нет', 'один частокол', 'одни каменные стены', 'одни бастионы'];
function atHome(guard: number, fort: number): string {
  const f = Math.min(3, fort);
  if (!guard) return `В городе ни одного нашего полка, ${ALONE[f]}.`;
  const troops = guard === 1 ? 'один полк' : `${count(guard)} ${guard < 5 ? 'полка' : 'полков'}`;
  return `У нас в городе ${troops}${f ? ` ${WALLS[f]}` : ', а стен нет'}.`;
}
const sentence = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;

const VERDICT: Readonly<Record<string, string>> = {
  'Не устоит': 'Если ударят, города нам не удержать!',
  'Может пасть': 'Если ударят, можем и не выстоять.',
  Устоит: 'Если ударят, город мы удержим.',
};

/** По письму на область, в порядке угроз: ответ — по самому опасному врагу, он первый. Потом — кто подошёл без войны. */
export function lettersOf(danger: readonly Threat[], came: readonly Arrival[]): Letter[] {
  const group = <T extends Threat | Arrival>(list: readonly T[]): T[][] => [...new Set(list.map((t) => t.province))].map((p) => list.filter((t) => t.province === p));
  return [
    ...group(danger).map((all): Letter => {
      const { name, town, city, guard } = all[0]!;
      const news = all.flatMap(({ foe, army, landing }, i) => [...(army.length ? [(all.findIndex((o) => o.army.length) < i ? beside : atBorder)(foe, army.length)] : []), ...(landing ? [atSea(foe, landing.ships, landing.room)] : [])]);
      const fate = fateWord(all[0]!);
      return { name, town, city, guard, foes: all, text: `${news.map(sentence).join(' ')} Напасть могут уже этим ходом. ${atHome(guard.length, city.fort)}`, verdict: VERDICT[fate]!, grave: fate !== 'Устоит' };
    }),
    ...group(came).map((all): Letter => {
      const { name, town, city, guard } = all[0]!;
      return { name, town, city, guard, foes: all.map((t) => ({ ...t, landing: null })), text: `${all.map((t, i) => sentence((i ? beside : atBorder)(t.foe, t.army.length))).join(' ')} ${atHome(guard.length, city.fort)}`, verdict: 'Войны меж нами нет, и этим ходом они не нападут.', grave: false };
    }),
  ];
}
