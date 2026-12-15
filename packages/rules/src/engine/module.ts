// Договор модуля правил. Модуль владеет своей частью состояния (slice):
// создаёт её, меняет только её, чужие читает через ctx.read и только для чтения.
// Друг друга модули не вызывают: связь — через события хода и реестр возможностей.

import type { Answer, DeepReadonly, GameEvent, ModuleId, Order, PowerId, Question, Rng, Verdict } from '../core/index.ts';
import type { Board } from '../board/index.ts';
import type { PhaseId } from './phases.ts';

export interface Settings {
  /** Державы партии в порядке, который движок использует везде, где нужен порядок. */
  readonly powers: readonly PowerId[];
  readonly startYear: number;
  /** Настройки модулей: ключ — id модуля. Модуль сам проверяет и заполняет умолчания. */
  readonly modules: Readonly<Record<ModuleId, unknown>>;
}

/** То, что модуль видит всегда: карта, время, настройки, части состояния. */
export interface ReadCtx {
  readonly board: Board;
  readonly turn: number;
  readonly year: number;
  readonly settings: Settings;
  /** Часть состояния любого модуля, только чтение. Тип берётся из api.ts того модуля. */
  read<T>(module: ModuleId): DeepReadonly<T>;
}

export interface InitCtx {
  readonly board: Board;
  readonly settings: Settings;
  readonly rng: Rng;
}

export interface PhaseCtx<S> extends ReadCtx {
  /** Своя часть состояния на начало вызова. */
  readonly self: DeepReadonly<S>;
  /** Принятые приказы этого хода, адресованные модулю. */
  readonly orders: readonly Order[];
  /** События, объявленные раньше в этом ходу (всеми модулями). */
  readonly events: readonly GameEvent[];
  /** Ответы на вопросы модуля. Пусто при первом вызове фазы. */
  readonly answers: readonly Answer[] | null;
  /** Свой поток случайности. */
  readonly rng: Rng;
}

/**
 * Итог фазы. Если есть `questions` и ответов ещё не было, остальное отбрасывается:
 * ход останавливается, после ответов та же фаза модуля вызывается заново с `answers`.
 */
export interface PhaseResult<S> {
  readonly state?: S;
  readonly events?: readonly GameEvent[];
  readonly questions?: readonly Question[];
}

export type OrderCheck = (order: Order, ctx: ReadCtx) => Verdict;

export interface RulesModule<S = unknown> {
  readonly id: ModuleId;
  init(ctx: InitCtx): S;
  /** Приказы, которые принимает модуль: имя → проверка. Имена уникальны среди модулей партии. */
  readonly orders?: Readonly<Record<string, OrderCheck>>;
  readonly phases?: Readonly<Partial<Record<PhaseId, (ctx: PhaseCtx<S>) => PhaseResult<S>>>>;
}

/** Помогает объявить модуль с выводом типа его части состояния. */
export const defineModule = <S>(module: RulesModule<S>): RulesModule<S> => module;
