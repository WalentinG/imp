// Что другие модули видят у credit. Казна и действующий предел долга лежат на складе (stock/api.ts).

import type { PowerId } from '../../core/index.ts';
import type { Bundle } from '../../content/index.ts';

export const CREDIT = 'credit';

export interface Credit {
  /** Д6, Д7: доход последних ходов, свежий в конце. */
  incomes: number[];
  /** Д11: ставка следующих процентов, в процентах за ход, без скидки науки (У22). */
  rate: number;
  /** Д13: кончился ли прошлый ход с долгом. */
  inDebt: boolean;
  /** Д14–Д18: сколько ходов подряд долг больше предела. */
  over: number;
}
export type CreditState = Record<PowerId, Credit>;

/** Данные события credit/interest. */
export interface Interest {
  readonly power: PowerId;
  /** Долг до процентов. */
  readonly debt: number;
  /** Со скидкой науки (У22). */
  readonly rate: number;
  readonly sum: number;
}

/** Данные события credit/warning: первый ход за пределом (Д14). */
export interface Warning {
  readonly power: PowerId;
  readonly debt: number;
  readonly limit: number;
}

/** Данные события credit/sold: что ушло с принудительной распродажи и за сколько (Д15). */
export interface Sold {
  readonly power: PowerId;
  readonly goods: Bundle;
  readonly sum: number;
}

/** Данные события credit/bankrupt (Д17). */
export interface Bankrupt {
  readonly power: PowerId;
  readonly debt: number;
}
