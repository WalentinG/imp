// Что другие модули видят у army: полки держав и малых стран.

import type { ProvinceId } from '../../board/index.ts';
import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { ATTACK_PRICE, CHEAP_ATTACKS, FOODS, MEDALS, eraOf, type RegimentKind } from '../../content/index.ts';
import { take, type Tally } from '../industry/api.ts';
import { cheapAttacks, type TechnologyState } from '../technology/api.ts';
import type { Fell, Field } from './battle.ts';

/** Бой той же функцией, что в движке: без `roll` — средний исход, с `diceOf(new Rng(…))` — один из возможных (Ч17). */
export { battle, type BattleResult, type Fell, type Field, type Fighter, type Roll } from './battle.ts';
/** Ч44, Ч45: земля области и высадка для боя за неё. */
export { fieldOf, groundOf } from './ground.ts';
/** Ч47: предел полков в бою и кто из стороны в него попадает. */
export { deployed, limitsOf, type Limits } from './deploy.ts';
export { diceOf } from './luck.ts';
/** Ч22: уйдёт ли армия без боя, увидев такую защиту. */
export { hopelessAttack } from './retreat.ts';
export { Rng } from '../../core/index.ts';

export const ARMY = 'army';

export interface Regiment {
  /** "portugal-pikemen-1"; имя остаётся и у полка, который сменил владельца или вид (Ш12). */
  id: string;
  /** Держава или малая страна. */
  owner: string;
  kind: RegimentKind;
  /** Ш1: полк стоит в области, а не на клетке. */
  province: ProvinceId;
  /** Потери, 0–99; на 100 полка уже нет. */
  losses: number;
  /** Ш13: очки за бои; сколько за них медалей, говорит medalsOf. */
  points: number;
}

/** Ш13: сколько медалей у полка с такими очками. */
export const medalsOf = (points: number): number => Math.min(MEDALS.max, Math.floor(points / MEDALS.points));

/** Сила полка (раздел 2): без медалей убывает вдвое быстрее потерь, с четырьмя — вровень с ними (Ш14). */
export const strengthOf = (losses: number, medals: number): number => Math.max(0, Math.floor(100 - (losses * (8 - medals)) / 4));

/** Потери, с которых сила 0 и полк разбит: 50, 57, 67, 80 и 100 при медалях от 0 до 4. */
export const breakingPoint = (medals: number): number => Math.floor(396 / (8 - medals)) + 1;

export const isBroken = ({ losses, points }: Pick<Regiment, 'losses' | 'points'>): boolean => losses >= breakingPoint(medalsOf(points));

/** Ч29: сколько стоит послать эти полки в атаку. */
export const attackCost = (science: DeepReadonly<TechnologyState>, power: PowerId, regiments: readonly DeepReadonly<Pick<Regiment, 'kind'>>[]): number =>
  Math.floor(regiments.reduce((sum, { kind }) => sum + (ATTACK_PRICE[eraOf(kind) - 1] ?? 0), 0) / (cheapAttacks(science, power) ? CHEAP_ATTACKS : 1));

export interface ArmyState {
  /** В порядке появления. */
  regiments: Regiment[];
}

/** Данные события army/enlisted. */
export interface Enlisted {
  readonly power: PowerId;
  readonly regiment: string;
  readonly kind: RegimentKind;
}

/** Данные события army/upgraded: у полка новый вид (Ш12), имя прежнее. */
export interface Upgraded {
  readonly power: PowerId;
  readonly regiment: string;
  readonly kind: RegimentKind;
}

/** Данные события army/disbanded: полк распущен приказом `demob` (Ш15). */
export interface Disbanded {
  readonly power: PowerId;
  readonly regiment: string;
}

/** Данные события army/medal: полк получил медаль (Ш13). */
export interface Medal {
  /** Владелец полка: держава или малая страна. */
  readonly power: string;
  readonly regiment: string;
  /** Сколько их стало. */
  readonly medals: number;
}

/** Данные события army/fed. */
export interface Fed {
  readonly power: PowerId;
  readonly eaten: Tally;
  /** Сколько полков осталось без еды. */
  readonly hungry: number;
}

/** Данные события army/died. */
export interface Died {
  /** Владелец полка: держава или малая страна. */
  readonly power: string;
  readonly regiment: string;
  readonly reason: 'бой' | 'голод' | 'некуда вернуться' | 'утонул';
}

/** Данные события army/marched: полки одного приказа, вышедшие из одной области. */
export interface Marched {
  readonly power: PowerId;
  readonly regiments: readonly string[];
  readonly from: ProvinceId;
  readonly to: ProvinceId;
}

/** Данные события army/battle: бой за область (Ч7–Ч18). */
export interface Battle {
  readonly province: ProvinceId;
  /** Откуда пришла армия (Ч3): области её полков до боя, по возрастанию; через море — те, где полки грузились. */
  readonly from: readonly ProvinceId[];
  readonly attacker: PowerId;
  /** null — ничья область; у колонии — её хозяин. */
  readonly defender: string | null;
  /** Победил атакующий. */
  readonly won: boolean;
  readonly rounds: number;
  /** Кто бился и кто ждал в запасе (`reserve`, потери прежние): пришедших разбитыми здесь нет (Ч16). */
  readonly losses: readonly Toll[];
  /** Уровень форта до боя и после (Ч21); 0 — форта нет. */
  readonly fort: { readonly from: number; readonly to: number };
  /** Как форт потерял уровень: пролом стены с края (Ч26) или разбитые пушки (Ч9). В записях до 30.12.2026 и если уровень цел — поля нет. */
  readonly fell?: Fell;
  /** Ч44, Ч45: земля, если она не открытая и форта нет, и высадка с моря. В записях до 30.12.2026 полей нет. */
  readonly ground?: NonNullable<Field['ground']>;
  readonly landing?: true;
  /** В записях до 26.12.2026 его нет. */
  readonly luck?: Luck;
  /** Ч22: чьи полки ушли без боя; их потери в `losses` прежние. Поля нет — бились обе стороны. */
  readonly withdrew?: 'attacker' | 'defender';
  /** Ч47: полки обеих сторон сверх предела — в бою не были. Все влезли — поля нет. */
  readonly reserve?: readonly string[];
}

/** Ч17: сколько у сторон вышло метких и слабых ударов. */
export interface Luck {
  readonly attacker: { readonly strong: number; readonly weak: number };
  readonly defender: { readonly strong: number; readonly weak: number };
}

/** Потери одного полка до боя и после. */
export interface Toll {
  readonly regiment: string;
  readonly from: number;
  readonly to: number;
}

/** Данные события army/ration (фаза 0): кому еда в последнюю очередь (Ш16). */
export interface Ration {
  readonly power: PowerId;
  readonly last: readonly string[];
}

/** Данные событий army/captured и politics/captured: область взята боем; `from` — прежний владелец, null — ничья. */
export interface Captured {
  readonly power: PowerId;
  readonly from: string | null;
  readonly province: ProvinceId;
}

/** Данные события army/joined: гарнизон присоединённой страны перешёл державе (Э12). */
export interface GarrisonJoined {
  readonly power: PowerId;
  readonly minor: string;
  readonly regiments: readonly string[];
}

/** Кому держава велела есть последними; из двух приказов действует первый. */
export const eatsLast = (events: readonly GameEvent[], power: PowerId): ReadonlySet<string> =>
  new Set((events.find((e) => e.type === 'army/ration' && (e.data as Ration).power === power)?.data as Ration | undefined)?.last ?? []);

/** Кто поел: сперва прочие, раньше появившиеся первыми, потом `last` — им оставляют `reserve` единиц для тех, кто ест позже. `eaten` пополняется. */
export function served(units: readonly DeepReadonly<{ id: string }>[], shelf: Tally, eaten: Tally, last: ReadonlySet<string> = new Set(), reserve = 0): ReadonlySet<string> {
  const pool = { ...shelf };
  const [first, rest] = [units.filter(({ id }) => !last.has(id)), units.filter(({ id }) => last.has(id))];
  const fed = first.slice(0, take(pool, FOODS, first.length, eaten));
  const spare = Math.max(0, FOODS.reduce((n, good) => n + (pool[good] ?? 0), 0) - reserve);
  return new Set([...fed, ...rest.slice(0, take(pool, FOODS, Math.min(rest.length, spare), eaten))].map(({ id }) => id));
}
