// Что другие модули видят у credit. Казна и действующий предел долга лежат на складе (stock/api.ts).

import type { PowerId } from '../../core/index.ts';

export const CREDIT = 'credit';

export interface Credit {
  /** Д6, Д7: доход последних ходов, свежий в конце. */
  incomes: number[];
  /** Д11: ставка следующих процентов, в процентах за ход. */
  rate: number;
  /** Д13: кончился ли прошлый ход с долгом. */
  inDebt: boolean;
}
export type CreditState = Record<PowerId, Credit>;

/** Данные события credit/interest. */
export interface Interest {
  readonly power: PowerId;
  /** Долг до процентов. */
  readonly debt: number;
  readonly rate: number;
  readonly sum: number;
}
