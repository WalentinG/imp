// Что другие модули видят у trade: планы торговли держав.

import type { PowerId } from '../../core/index.ts';
import type { TradeGood } from '../../content/index.ts';

export const TRADE = 'trade';

/** Товар → сколько. */
export type Lots = Partial<Record<TradeGood, number>>;

/** Т3: план держится, пока его не сменят. */
export interface TradePlan {
  /** Т5: сколько купить самое большее. */
  bids: Lots;
  offers: Lots;
}

export interface TradeState {
  plans: Record<PowerId, TradePlan>;
}
