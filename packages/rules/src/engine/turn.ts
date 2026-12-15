// Состояние партии и расчёт хода по 12 фазам. Все функции чистые:
// вход не меняется, на выходе новое состояние. Части состояния замораживаются,
// чтобы модуль не мог тайком поменять свою или чужую часть.

import {
  OK,
  Rng,
  no,
  streamSeed,
  type Answer,
  type GameEvent,
  type ModuleId,
  type Order,
  type Question,
  type Verdict,
} from '../core/index.ts';
import type { Board } from '../board/index.ts';
import type { ReadCtx, Settings } from './module.ts';
import { PHASES, nextYear } from './phases.ts';
import type { Registry } from './registry.ts';

/** Ход остановлен на вопросах: где продолжить и что уже накоплено за ход. */
export interface Pending {
  readonly phase: number;
  readonly step: number;
  readonly orders: readonly Order[];
  readonly events: readonly GameEvent[];
  readonly questions: readonly Question[];
}

export interface GameState {
  readonly format: 1;
  readonly seed: number;
  /** Номер хода, который сейчас ждёт приказов. Первый ход — 1. */
  readonly turn: number;
  readonly year: number;
  readonly settings: Settings;
  /** Состояние потока случайности каждого модуля. */
  readonly rng: Readonly<Record<ModuleId, number>>;
  /** Части состояния модулей. Владелец — модуль с тем же id. */
  readonly modules: Readonly<Record<ModuleId, unknown>>;
  readonly pending: Pending | null;
}

export interface TurnOutcome {
  readonly state: GameState;
  /** done — ход посчитан; awaiting — нужны ответы (`answerQuestions`). */
  readonly status: 'done' | 'awaiting';
  readonly questions: readonly Question[];
  /** События хода; пока ход не досчитан, пусто. */
  readonly events: readonly GameEvent[];
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

export function initialState(board: Board, registry: Registry, settings: Settings, seed: number): GameState {
  if (!Number.isInteger(seed)) throw new Error(`Номер партии должен быть целым: ${seed}`);
  if (new Set(settings.powers).size !== settings.powers.length || settings.powers.length === 0)
    throw new Error('Список держав пуст или с повторами');
  const rng: Record<ModuleId, number> = {};
  const modules: Record<ModuleId, unknown> = {};
  for (const module of registry.modules) {
    const stream = new Rng(streamSeed(seed, module.id));
    modules[module.id] = module.init({ board, settings, rng: stream });
    rng[module.id] = stream.state;
  }
  return deepFreeze({ format: 1, seed, turn: 1, year: settings.startYear, settings, rng, modules, pending: null });
}

function readCtx(board: Board, state: GameState): ReadCtx {
  return {
    board,
    turn: state.turn,
    year: state.year,
    settings: state.settings,
    read: (id) => {
      if (!(id in state.modules)) throw new Error(`Модуля ${id} нет в партии`);
      return state.modules[id] as never;
    },
  };
}

export function validateOrder(board: Board, registry: Registry, state: GameState, order: Order): Verdict {
  if (state.pending) return no('ход ждёт ответов на вопросы');
  if (!state.settings.powers.includes(order.power)) return no(`нет державы ${order.power}`);
  const owner = registry.orderOwner.get(order.order);
  if (!owner) return no(`неизвестный приказ ${order.order}`);
  return owner.orders?.[order.order]?.(order, readCtx(board, state)) ?? OK;
}

/** Считает ход. Все приказы проверяются по состоянию на начало хода; отклонённые попадают в события. */
export function resolveTurn(board: Board, registry: Registry, state: GameState, orders: readonly Order[]): TurnOutcome {
  if (state.pending) throw new Error('Ход ждёт ответов: вызовите answerQuestions');
  const accepted: Order[] = [];
  const events: GameEvent[] = [];
  for (const order of orders) {
    const verdict = validateOrder(board, registry, state, order);
    if (verdict.ok) accepted.push(order);
    else events.push({ type: 'engine/orderRejected', data: { order, reason: verdict.reason } });
  }
  return run(board, registry, state, { phase: 0, step: 0, orders: accepted, events, questions: [] }, null);
}

/** Продолжает остановленный ход. Ответ нужен на каждый заданный вопрос, лишних быть не должно. */
export function answerQuestions(board: Board, registry: Registry, state: GameState, answers: readonly Answer[]): TurnOutcome {
  const pending = state.pending;
  if (!pending) throw new Error('Ход не ждёт ответов');
  const asked = new Set(pending.questions.map((q) => q.id));
  const given = new Set(answers.map((a) => a.id));
  if (given.size !== answers.length || asked.size !== given.size || [...asked].some((id) => !given.has(id)))
    throw new Error('Ответы не совпадают с вопросами');
  return run(board, registry, state, pending, answers);
}

function run(board: Board, registry: Registry, state: GameState, from: Pending, answers: readonly Answer[] | null): TurnOutcome {
  const modules: Record<ModuleId, unknown> = { ...state.modules };
  const rng: Record<ModuleId, number> = { ...state.rng };
  const events: GameEvent[] = [...from.events];
  const current = (): GameState => ({ ...state, modules, rng, pending: null });

  for (let phase = from.phase; phase < PHASES.length; phase++) {
    const steps = registry.steps[phase] ?? [];
    for (let step = phase === from.phase ? from.step : 0; step < steps.length; step++) {
      const { module, run: handler } = steps[step]!;
      const resumed = phase === from.phase && step === from.step ? answers : null;
      const stream = new Rng(rng[module.id]!);
      const result = handler({
        ...readCtx(board, current()),
        self: modules[module.id] as never,
        orders: from.orders.filter((o) => registry.orderOwner.get(o.order) === module),
        events,
        answers: resumed,
        rng: stream,
      });
      if (result.questions?.length) {
        if (resumed) throw new Error(`${module.id}: вопросы после ответов`);
        const pending: Pending = { phase, step, orders: from.orders, events, questions: result.questions };
        return { state: deepFreeze({ ...current(), pending }), status: 'awaiting', questions: result.questions, events: [] };
      }
      if (result.state !== undefined) modules[module.id] = deepFreeze(result.state);
      rng[module.id] = stream.state;
      events.push(...(result.events ?? []));
    }
  }
  const done: GameState = { ...current(), turn: state.turn + 1, year: nextYear(state.year) };
  return { state: deepFreeze(done), status: 'done', questions: [], events: deepFreeze(events) };
}
