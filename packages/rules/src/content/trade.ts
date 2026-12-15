// Числа торговли. Источник: «Свод правил — торговля», разделы 2 и 5.

import type { Good } from './goods.ts';

/** Т1, Т2: чем торгуют и в каком порядке разбирают товары. Еды и денег здесь нет. */
export const TRADE_GOODS = [
  'cloth', 'lumber', 'paper', 'bronze', 'castIron', 'steel', 'sugar', 'cigars', 'hats',
  'wool', 'cotton', 'timber', 'iron', 'coal', 'copper', 'tin', 'horses', 'sugarCane', 'tobacco', 'furs',
] as const satisfies readonly Good[];
export type TradeGood = (typeof TRADE_GOODS)[number];
export const isTradeGood = (name: string): name is TradeGood => (TRADE_GOODS as readonly string[]).includes(name);

/** Т4: на сколько разных товаров держава подаёт заявки за ход [М]. */
export const MAX_BIDS = 3;
