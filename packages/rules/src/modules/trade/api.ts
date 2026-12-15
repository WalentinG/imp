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

/** Данные события trade/deal. */
export interface Deal {
  readonly seller: string;
  readonly buyer: string;
  readonly good: TradeGood;
  readonly count: number;
  readonly price: number;
}

/** Данные события trade/cut: план выполнен не целиком. `market` — не нашлось другой стороны. */
export interface Cut {
  readonly power: PowerId;
  readonly side: 'bid' | 'offer';
  readonly good: TradeGood;
  readonly planned: number;
  readonly count: number;
  readonly reason: 'stock' | 'holds' | 'money' | 'market';
}
