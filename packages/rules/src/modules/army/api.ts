// Что другие модули видят у army: полки держав и малых стран.

import type { ProvinceId } from '../../board/index.ts';
import type { PowerId } from '../../core/index.ts';
import type { RegimentKind } from '../../content/index.ts';
import type { Tally } from '../industry/api.ts';

export const ARMY = 'army';

export interface Regiment {
  /** "portugal-pikemen-1"; имя остаётся и у полка, который сменил владельца. */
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

/** Данные события army/fed. */
export interface Fed {
  readonly power: PowerId;
  readonly eaten: Tally;
  /** Сколько полков осталось без еды. */
  readonly hungry: number;
}

/** Данные события army/died. */
export interface Died {
  readonly power: PowerId;
  readonly regiment: string;
  readonly reason: string;
}

/** Данные события army/marched: полки одного приказа, вышедшие из одной области. */
export interface Marched {
  readonly power: PowerId;
  readonly regiments: readonly string[];
  readonly from: ProvinceId;
  readonly to: ProvinceId;
}

/** Данные события army/joined: гарнизон присоединённой страны перешёл державе (Э12). */
export interface GarrisonJoined {
  readonly power: PowerId;
  readonly minor: string;
  readonly regiments: readonly string[];
}
