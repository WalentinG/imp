// Что другие модули видят у diplomacy: отношения держав с малыми странами на карте, представительства, войны.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Mission } from '../../content/index.ts';

/** Й16, Й17: на какую область можно нападать. */
export { noWarWith, uncharted } from './attack.ts';

export const DIPLOMACY = 'diplomacy';

/** Держава → малая страна на карте → что между ними. */
export type Ties<T> = Record<PowerId, Record<string, T>>;

export interface DiplomacyState {
  /** А6: отношения, целые, не меньше нуля; есть у каждой державы с каждой независимой страной на карте. */
  relations: Ties<number>;
  /** А5: что у державы стоит в стране; нет записи — ничего. */
  missions: Ties<Mission>;
  /** А9: план помощи — сколько долларов за ход дарить стране; держится, пока его не сменят. */
  aid: Ties<number>;
  /** Ю1: идущие войны: кто объявил и кому. Объявляет всегда держава. */
  wars: [PowerId, string][];
  /** Ю3: предложения мира прошлого хода, на которые ещё можно ответить: от кого и кому. */
  offers: [PowerId, PowerId][];
  /** Ы8: пакты о ненападении: держава и малая страна; держатся, пока страна независима (Ы10). */
  pacts: [PowerId, string][];
  /** Ы1: отношения двух держав, одно число на пару от −100 до 100; ключ — `pairKey`. */
  standing: Record<string, number>;
  /** Ы12: союзы держав; ключ — `pairKey`. */
  alliances: string[];
  /** Ы16: вызовы союзникам, которые ещё ждут ответа: с прошлого хода. */
  calls: Call[];
  /** Ы23: просьбы о защите: страна и напавшая на неё держава; живут до конца следующего хода. */
  pleas: [string, PowerId][];
  /** Ы12: предложения союза, на которые ещё можно ответить (этого хода и прошлого): от кого и кому. */
  proposals: [PowerId, PowerId][];
  /** Ы31: приглашения в империю прошлого хода, на которые ещё можно согласиться: кто звал и кого. */
  unions: [PowerId, PowerId][];
}

/** Приказ `aid`: страна → сумма (А8). */
export type AidPlan = Record<string, number>;

type State = DeepReadonly<DiplomacyState>;

/** А6: отношения державы со страной; у страны не с карты их нет — ноль. */
export const relationOf = (state: State, power: PowerId, minor: string): number => state.relations[power]?.[minor] ?? 0;

export const missionOf = (state: State, power: PowerId, minor: string): Mission | null => state.missions[power]?.[minor] ?? null;

/** Ы1: ключ пары держав; порядок имён не важен. */
export const pairKey = (a: PowerId, b: PowerId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Ы1: отношения двух держав; у пары, которой нет, — ноль. */
export const standingOf = (state: State, a: PowerId, b: PowerId): number => state.standing[pairKey(a, b)] ?? 0;

/** Ы12: союзники ли две державы. */
export const alliedWith = (state: State, a: PowerId, b: PowerId): boolean => state.alliances.includes(pairKey(a, b));

/** Ы12: союзники державы. */
export const alliesOf = (state: State, power: PowerId): PowerId[] =>
  state.alliances.map((key) => key.split('|')).filter((pair) => pair.includes(power)).map(([a, b]) => (a === power ? b! : a!));

/** Ы8: есть ли пакт державы с малой страной. */
export const hasPact = (state: State, power: PowerId, minor: string): boolean => state.pacts.some(([p, m]) => p === power && m === minor);

/** Ю1: идёт ли война между двумя странами; порядок имён не важен. */
export const atWar = (state: State, a: string, b: string): boolean => state.wars.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Ы34: в какие войны с державами вступят `a` и `b`, став союзниками: каждый — во все войны другого, кроме войн со своими союзниками. */
export function sharedWars(state: State, a: PowerId, b: PowerId, powers: readonly PowerId[]): Pact[] {
  const foes = (p: PowerId): PowerId[] => powers.filter((q) => q !== a && q !== b && atWar(state, p, q));
  const joins = (power: PowerId, friend: PowerId): Pact[] => foes(friend).filter((to) => !atWar(state, power, to) && !alliedWith(state, power, to)).map((to) => ({ power, to }));
  return [...joins(a, b), ...joins(b, a)];
}

/** Ы16: вызов — союзник `ally` жертвы `victim` может ответить войной на напавшего `attacker`; это и данные события diplomacy/called. */
export interface Call {
  readonly ally: PowerId;
  readonly victim: PowerId;
  readonly attacker: PowerId;
}

/** Ы17: кто и по какой причине объявил войну: сам, в ответ на вызов, заступаясь или вслед за новым союзником (Ы34). */
export type WarReason = 'own' | 'call' | 'defence' | 'alliance';

/** Данные события diplomacy/war. */
export interface Declared {
  readonly power: PowerId;
  readonly to: string;
  readonly reason: WarReason;
}

/** Данные событий diplomacy/peaceOffered, diplomacy/peace, diplomacy/allianceOffered и diplomacy/unionOffered; в peace `power` — кто объявлял войну. */
export interface Pact {
  readonly power: PowerId;
  readonly to: string;
}

/** Данные события diplomacy/opened: представительство работает со следующего хода (А4). */
export interface Opened {
  readonly power: PowerId;
  readonly minor: string;
  readonly mission: Mission;
}

/** Данные события diplomacy/relation: отношения за ход изменились. */
export interface Relation {
  readonly power: PowerId;
  readonly minor: string;
  readonly from: number;
  readonly to: number;
}

/** Данные события diplomacy/aided: подарок оплачен (А8). */
export interface Aided {
  readonly power: PowerId;
  readonly minor: string;
  readonly sum: number;
}

/** Данные события diplomacy/joined: страна согласилась (А12), ушла к заступнику (Ы25), или согласилась держава (Ы31, `minor` — её имя); области передаёт politics (А13). */
export interface Joined {
  readonly power: PowerId;
  readonly minor: string;
}

/** Данные события diplomacy/standing: отношения двух держав за ход изменились (Ы1). */
export interface Standing {
  readonly a: PowerId;
  readonly b: PowerId;
  readonly from: number;
  readonly to: number;
}

/** Данные события diplomacy/pact: пакт заключён (Ы8). */
export interface Treaty {
  readonly power: PowerId;
  readonly minor: string;
}

/** Данные события diplomacy/breach: держава нарушила слово (Ы11); `reason` — что она сделала. */
export interface Breach {
  readonly power: PowerId;
  readonly reason: 'pact' | 'ally' | 'call';
}

/** Данные события diplomacy/allied: союз заключён (Ы12); имена по алфавиту. */
export interface Allied {
  readonly a: PowerId;
  readonly b: PowerId;
}

/** Данные события diplomacy/allianceEnded: союз кончился; `power` — кто его кончил, `reason` — как (Ы15, Ы18, Ы11, Ы22). */
export interface AllianceEnded {
  readonly power: PowerId;
  readonly with: PowerId;
  readonly reason: 'leave' | 'refusal' | 'war' | 'peace';
}

/** Данные события diplomacy/pleaded: страна просит защиты от напавшей державы (Ы23). */
export interface Pleaded {
  readonly minor: string;
  readonly attacker: PowerId;
}
