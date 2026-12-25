// Числа науки и проекта: места, цена для отставшего, вклад, шанс (У2, У8, У9, У12, У13, У30, У31). Одни на движок, ботов и экран.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import { CATCH_UP, FOREIGN_KNOWLEDGE, MAX_PAYMENT, PROJECTS, TECHS, type TechId } from '../../content/index.ts';
import type { TechnologyState } from './api.ts';

/** У2, У13: сколько проектов держава ведёт одновременно. */
export const placesOf = (known: DeepReadonly<TechId[]>): number => PROJECTS + known.reduce((sum, id) => sum + TECHS[id].slots, 0);

export interface TechPrice {
  /** У4: полная цена; от неё считается предел взноса У5. */
  readonly full: number;
  /** У30: цена для этой державы сейчас. */
  readonly price: number;
  /** Другие державы, что науку знают; павшая — тоже. */
  readonly knowers: readonly PowerId[];
  /** Сколько ходов назад её открыл первый; никто не знает — 0. */
  readonly age: number;
  /** Скидка в процентах и её части; из-за предела вся бывает меньше их суммы. */
  readonly less: number;
  readonly lessPowers: number;
  readonly lessTurns: number;
}

/** У30: цена науки для державы `power` на ходу `turn`. Наука без хода открытия известна с начала партии. */
export function priceOf(state: DeepReadonly<TechnologyState>, power: PowerId, id: TechId, turn: number): TechPrice {
  const full = TECHS[id].price;
  const knowers = Object.keys(state).filter((p) => p !== power && state[p]!.known.includes(id));
  const age = Math.max(0, ...knowers.map((p) => turn - (state[p]!.since?.[id] ?? 1)));
  const lessPowers = knowers.length * CATCH_UP.power;
  const lessTurns = Math.min(CATCH_UP.maxTurns, age * CATCH_UP.turn);
  const less = Math.min(CATCH_UP.max, lessPowers + lessTurns);
  return { full, price: (full * (100 - less)) / 100, knowers, age, less, lessPowers, lessTurns };
}

export interface Project extends TechPrice {
  /** Накоплено до хода и сколько нужно, чтобы открыть наверняка: две цены (У8). */
  readonly was: number;
  readonly of: number;
  /** У9: чужие знания за ход. */
  readonly help: number;
  /** Сколько долларов спишут: не больше предела У5 (в старом сохранении план бывает больше) и не больше, чем нужно для верного открытия (У31). */
  readonly pay: number;
  /** Весь вклад хода: деньги с прибавкой У12, вниз, и чужие знания. */
  readonly gain: number;
}

/** Проект державы на ходу `turn` при вкладе `money` долларов. */
export function projectOf(state: DeepReadonly<TechnologyState>, power: PowerId, id: TechId, money: number, turn: number): Project {
  const { known, saved } = state[power]!;
  const cost = priceOf(state, power, id, turn);
  const [was, of] = [saved[id] ?? 0, 2 * cost.price];
  const help = Math.round((cost.knowers.length * cost.price * FOREIGN_KNOWLEDGE) / 100);
  const percent = known.reduce((sum, own) => sum + TECHS[own].boost, 100);
  const pay = Math.min(money, (cost.full * MAX_PAYMENT) / 100, Math.max(0, Math.ceil(((of - was - help) * 100) / percent)));
  return { ...cost, was, of, help, pay, gain: Math.floor((pay * percent) / 100) + help };
}
