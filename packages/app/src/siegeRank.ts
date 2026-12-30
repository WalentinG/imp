// «Как брать форт»: наименьшее войско на форт каждого уровня — боем движка, из полков, которые игрок уже нанимает. DOM нет.
import { BATTLE_LIMIT, type Arm, type RegimentKind } from '@imp/rules/content';
import { battle, type Fighter } from '@imp/rules/modules/army';
import { eraOf } from './economyKinds.ts';
import { GUNS_AT } from './loreSquads.ts';
import { oddsOf } from './odds.ts';

/** Новейший вид рода, который игрок нанимает; род ещё закрыт — `null`. */
export type Hired = (arm: Arm) => RegimentKind | null;
/** Роды и сколько полков: сзади вперёд. */
export type Men = readonly (readonly [Arm, number])[];
export interface Plan {
  readonly name: string;
  /** Кого показать, пока род закрыт или форт не взять. */
  readonly arms: readonly Arm[];
  /** Составы на пробу, от малого к большому; `level` — уровень форта. */
  tries(level: number): readonly Men[];
}
/** Чем кончится: хватит такого войска, не взять, но десять полков собьют уровень, — или никак. */
export type Answer = { readonly men: Men } | 'siege' | 'never';
export interface Place {
  readonly plan: Plan;
  /** По уровням 1–3: пустой форт и он же с двумя полками линейной пехоты. */
  readonly forts: readonly { readonly empty: Answer; readonly held: Answer }[];
}

export const LEVELS = [1, 2, 3] as const;
/** Полков в форте с гарнизоном. */
export const GUARD = 2;
/** Войско годится, если берёт форт хотя бы в стольких боях из ста. */
export const SURE = 80;
const TRIES = 60;
/** Перед орудиями — хотя бы два полка. */
const SCREEN = 2;
const upTo = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** На каждую пушку форта — своё орудие, не меньше: одно на две сходит с рук, пока ему везёт. */
const withGuns = (name: string, gun: Arm): Plan => ({
  name, arms: [gun, 'lineInfantry'],
  tries: (level) => upTo(level + SCREEN, BATTLE_LIMIT).flatMap((all) => upTo(level, Math.min(BATTLE_LIMIT / 2, all - SCREEN)).map((guns): Men => [[gun, guns], ['lineInfantry', all - guns]])),
});
export const PLANS: readonly Plan[] = [
  withGuns('Лёгкие пушки и пехота', 'lightArtillery'),
  withGuns('Тяжёлые пушки и пехота', 'heavyArtillery'),
  { name: 'Одни стрелки, без пушек', arms: ['heavyInfantry'], tries: () => upTo(SCREEN, BATTLE_LIMIT).map((n): Men => [['heavyInfantry', n]]) },
  { name: 'Одна конница, без пушек', arms: ['lanceCavalry'], tries: () => [[['lanceCavalry', BATTLE_LIMIT]]] },
];

const troops = (men: Men, hired: Hired, side: string): Fighter[] =>
  men.flatMap(([arm, n]) => Array.from({ length: n }, () => hired(arm)!)).map((kind, i) => ({ id: `${side}${i}`, kind, losses: 0, points: 0 }));

function answer(plan: Plan, hired: Hired, level: number, guard: number): Answer {
  // Враг — ровня: пушки форта той же поры, что пехота игрока.
  const guns = GUNS_AT[eraOf(hired('lineInfantry')!)]!;
  const foes = troops([['lineInfantry', guard]], hired, 'd');
  const tries = plan.tries(level);
  for (const men of tries) {
    const ours = troops(men, hired, 'a');
    // Средний бой проигран — случай пробовать незачем: так счёт в десять раз короче.
    if (battle(ours, foes, level, guns).won && oddsOf(ours, foes, level, guns, TRIES).chance >= SURE) return { men };
  }
  const full = tries.filter((men) => men.reduce((sum, [, n]) => sum + n, 0) === BATTLE_LIMIT);
  return full.some((men) => battle(troops(men, hired, 'a'), foes, level, guns).silenced) ? 'siege' : 'never';
}

/** Все форты таким войском; `null` — чего-то в нём ещё не нанять. */
export const tryPlan = (plan: Plan, hired: Hired): Place | null =>
  [...plan.arms, 'lineInfantry' as const].every(hired) ? { plan, forts: LEVELS.map((level) => ({ empty: answer(plan, hired, level, 0), held: answer(plan, hired, level, GUARD) })) } : null;

const NOT = { siege: 100, never: 1000 } as const;
export const sizeOf = (a: Answer): number => (typeof a === 'string' ? NOT[a] : a.men.reduce((sum, [, n]) => sum + n, 0));
const need = ({ forts }: Place): number => forts.reduce((sum, { empty, held }) => sum + sizeOf(empty) + sizeOf(held), 0);
/** Лучше тот, кому на все форты вместе нужно меньше полков. */
export const better = (a: Place, b: Place): number => need(a) - need(b);
export const siegeRank = (hired: Hired): Place[] => PLANS.flatMap((plan) => tryPlan(plan, hired) ?? []).sort(better);
