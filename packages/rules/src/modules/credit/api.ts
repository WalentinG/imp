// Что другие модули видят у credit. Казна и действующий предел долга лежат на складе (stock/api.ts).

import type { PowerId } from '../../core/index.ts';

export const CREDIT = 'credit';

export interface Credit {
  /** Д6, Д7: доход последних ходов, свежий в конце. */
  incomes: number[];
}
export type CreditState = Record<PowerId, Credit>;
