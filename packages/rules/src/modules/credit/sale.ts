// Принудительная распродажа склада (Д15, Д16).

import type { DeepReadonly } from '../../core/index.ts';
import { SALE_SHARE, TRADE_GOODS, type Good } from '../../content/index.ts';
import type { Shelf } from '../stock/api.ts';
import type { TradeState } from '../trade/api.ts';

/** Продаёт товары по порядку Т2, пока не выручит `need` или товары не кончатся. */
export function sellOff(shelf: DeepReadonly<Shelf>, prices: DeepReadonly<TradeState['prices']>, need: number): { goods: Partial<Record<Good, number>>; sum: number } {
  const goods: Partial<Record<Good, number>> = {};
  let sum = 0;
  for (const good of TRADE_GOODS) {
    if (sum >= need) break;
    const price = Math.floor(prices[good] * SALE_SHARE);
    const count = Math.min(shelf[good], Math.ceil((need - sum) / price));
    if (!count) continue;
    goods[good] = count;
    sum += count * price;
  }
  return { goods, sum };
}
