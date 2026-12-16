// Что другие модули видят у trade: планы торговли держав, мировые цены, очередь держав.

import type { GameEvent, PowerId } from '../../core/index.ts';
import type { TradeGood } from '../../content/index.ts';

/** Малая страна в настройке партии (В1–В3). */
export type { Minor } from './minors.ts';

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
  /** Ц2: цены, по которым пойдут сделки ближайшего хода. */
  prices: Record<TradeGood, number>;
}

/** Б3: ряд держав этого хода: по кругу, в нечётный ход с конца. */
export function turnOrder(powers: readonly PowerId[], turn: number): PowerId[] {
  const from = Math.floor(turn / 2) % powers.length;
  const row = [...powers.slice(from), ...powers.slice(0, from)];
  return turn % 2 ? row.reverse() : row;
}

/** Данные события trade/deal. */
export interface Deal {
  readonly seller: string;
  readonly buyer: string;
  readonly good: TradeGood;
  readonly count: number;
  readonly price: number;
}

/** Сделки хода по порядку. Спрашивать после фазы `trade`. */
export const dealsIn = (events: readonly GameEvent[]): Deal[] => events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal);

/** Ф3, Ф4: что держава везёт своими трюмами: купленное и проданное ею малым странам. `powers` — державы партии. */
export function tradeCargo(events: readonly GameEvent[], powers: readonly PowerId[], power: PowerId): Lots {
  const cargo: Lots = {};
  for (const { seller, buyer, good, count } of dealsIn(events)) if (buyer === power || (seller === power && !powers.includes(buyer))) cargo[good] = (cargo[good] ?? 0) + count;
  return cargo;
}

/** Данные события trade/profit: держава получит долю выручки страны за сырьё с купленной земли (Й31). */
export interface Profit {
  readonly power: PowerId;
  readonly country: string;
  readonly money: number;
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

/** Данные события trade/priced: товар просили или предлагали. `to` — цена следующего хода. */
export interface Priced {
  readonly good: TradeGood;
  readonly from: number;
  readonly to: number;
  readonly demand: number;
  readonly supply: number;
}
