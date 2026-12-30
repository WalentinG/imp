// «Как брать форт»: составы войска от лучшего к худшему — боем движка, из полков, которые игрок уже нанимает. DOM нет.
import type { Arm, RegimentKind } from '@imp/rules/content';
import { isBroken, type Fighter } from '@imp/rules/modules/army';
import { oddsOf } from './odds.ts';

/** Новейший вид рода, который игрок нанимает; род ещё закрыт — `null`. */
export type Hired = (arm: Arm) => RegimentKind | null;

/** Чем кончается штурм: сколько боёв из ста взяли и сколько своих разбито в среднем. */
export interface Storm {
  readonly chance: number;
  readonly broken: number;
}
export interface Plan {
  readonly name: string;
  /** Роды и сколько полков: сзади вперёд. */
  readonly men: readonly (readonly [Arm, number])[];
}
export interface Place extends Plan {
  /** Против малого и большого форта (`FORTS`). */
  readonly small: Storm;
  readonly big: Storm;
}

/** Форты, на которых меряем: уровень и полки линейной пехоты внутри. Малый берут почти все, большой — уже немногие: на нём и видно, кто лучше. */
export const FORTS = { small: { level: 1, guard: 2 }, big: { level: 2, guard: 3 } } as const;
/** Во всех составах полков поровну, иначе сравнивать нечего. */
export const TROOPS = 6;
export const PLANS: readonly Plan[] = [
  { name: 'Лёгкие пушки и пехота', men: [['lightArtillery', 2], ['lineInfantry', 4]] },
  { name: 'Тяжёлые пушки и пехота', men: [['heavyArtillery', 2], ['lineInfantry', 4]] },
  { name: 'Одна пехота на штурм', men: [['lineInfantry', TROOPS]] },
  { name: 'Одни стрелки', men: [['heavyInfantry', TROOPS]] },
  { name: 'Лучники и пехота', men: [['archers', 2], ['lineInfantry', 4]] },
];
export const RIDERS: Plan = { name: 'Одна конница', men: [['lanceCavalry', TROOPS]] };

const TRIES = 60;
const troops = (men: Plan['men'], hired: Hired, side: string): Fighter[] =>
  men.flatMap(([arm, n]) => Array.from({ length: n }, () => hired(arm)!)).map((kind, i) => ({ id: `${side}${i}`, kind, losses: 0, points: 0 }));

/** Штурм обоих фортов таким войском; `null` — чего-то в нём ещё не нанять. */
export function tryPlan(plan: Plan, hired: Hired): Place | null {
  if (plan.men.some(([arm]) => !hired(arm))) return null;
  const ours = troops(plan.men, hired, 'a');
  const mine = new Set(ours.map(({ id }) => id));
  const storm = ({ level, guard }: (typeof FORTS)[keyof typeof FORTS]): Storm => {
    const { chance, played } = oddsOf(ours, troops([['lineInfantry', guard]], hired, 'd'), level, 'royal', TRIES);
    const broken = played.reduce((sum, { losses }) => sum + losses.filter(({ regiment, to }) => mine.has(regiment) && isBroken({ losses: to, points: 0 })).length, 0);
    return { chance, broken: broken / played.length };
  };
  return { ...plan, small: storm(FORTS.small), big: storm(FORTS.big) };
}

/** Сперва — кто чаще берёт большой форт, потом — малый, потом — кто теряет меньше. */
export const better = (a: Place, b: Place): number =>
  b.big.chance - a.big.chance || b.small.chance - a.small.chance || a.big.broken + a.small.broken - b.big.broken - b.small.broken;
export const siegeRank = (hired: Hired): Place[] => PLANS.flatMap((plan) => tryPlan(plan, hired) ?? []).sort(better);

const WORDS = [[90, 'возьмёт почти всегда'], [65, 'чаще возьмёт'], [35, 'через раз'], [5, 'возьмёт редко'], [0, 'не возьмёт']] as const;
export const chanceWord = ({ chance }: Storm): string => WORDS.find(([from]) => chance >= from)![1];
/** «разбито 2 из 6». */
export const brokenWord = ({ broken }: Storm): string => (Math.round(broken) ? `разбито ${Math.round(broken)} из ${TROOPS}` : 'разбитых нет');
