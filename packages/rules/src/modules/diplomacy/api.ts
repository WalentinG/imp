// Что другие модули видят у diplomacy: представительства держав в малых странах на карте.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Mission } from '../../content/index.ts';

export const DIPLOMACY = 'diplomacy';

/** Держава → малая страна на карте → что между ними. */
export type Ties<T> = Record<PowerId, Record<string, T>>;

export interface DiplomacyState {
  /** А5: что у державы стоит в стране; нет записи — ничего. */
  missions: Ties<Mission>;
}

type State = DeepReadonly<DiplomacyState>;

export const missionOf = (state: State, power: PowerId, minor: string): Mission | null => state.missions[power]?.[minor] ?? null;

/** Данные события diplomacy/opened: представительство работает со следующего хода (А4). */
export interface Opened {
  readonly power: PowerId;
  readonly minor: string;
  readonly mission: Mission;
}
