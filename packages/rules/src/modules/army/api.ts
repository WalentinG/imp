// Что другие модули видят у army: полки держав и малых стран.

import type { ProvinceId } from '../../board/index.ts';
import type { PowerId } from '../../core/index.ts';
import type { RegimentKind } from '../../content/index.ts';
import type { Tally } from '../industry/api.ts';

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
}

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
  readonly reason: 'бой' | 'голод' | 'некуда вернуться';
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
  readonly attacker: PowerId;
  /** null — ничья область. */
  readonly defender: string | null;
  /** Победил атакующий. */
  readonly won: boolean;
  readonly rounds: number;
  /** Только те, кто бился: пришедших разбитыми здесь нет (Ч16). */
  readonly losses: readonly Toll[];
  /** Уровень форта до боя и после (Ч21); 0 — форта нет. */
  readonly fort: { readonly from: number; readonly to: number };
}

/** Потери одного полка до боя и после. */
export interface Toll {
  readonly regiment: string;
  readonly from: number;
  readonly to: number;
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
