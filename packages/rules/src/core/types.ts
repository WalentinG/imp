// Общие типы, которые не знают ни о карте, ни о правилах.

export type PowerId = string;
export type ModuleId = string;

/** Приказ державы. `order` — имя приказа; какой модуль его принимает, решает реестр модулей. */
export interface Order {
  readonly power: PowerId;
  readonly order: string;
  readonly [field: string]: unknown;
}

export type Verdict = { readonly ok: true } | { readonly ok: false; readonly reason: string };

export const OK: Verdict = Object.freeze({ ok: true });
export const no = (reason: string): Verdict => ({ ok: false, reason });

/** Событие хода. `type` — "модуль/имя", `data` описывает модуль-источник в своём api. */
export interface GameEvent {
  readonly type: string;
  readonly data?: unknown;
}

/** Вопрос игроку посреди хода (купить ли товар, принять ли союз). */
export interface Question {
  readonly id: string;
  readonly power: PowerId;
  readonly module: ModuleId;
  readonly kind: string;
  readonly data?: unknown;
}

export interface Answer {
  readonly id: string;
  readonly value: unknown;
}

/** Только чтение на любую глубину: чужие части состояния модулю отдаются так. */
export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
