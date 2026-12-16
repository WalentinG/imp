// Числа Нового Света. Источник: «Свод правил — новый свет», разделы 5 и 6.

import type { Good } from './goods.ts';
import { START_PRICE, isTradeGood } from './trade.ts';

/** Й34: сколько долларов даёт единица богатства: пряности [М], остальные [И]. */
export const RICHES = Object.freeze({ spices: 50, silver: 100, gold: 200, gems: 300, diamonds: 400 }) satisfies Readonly<Partial<Record<Good, number>>>;
export type Rich = keyof typeof RICHES;
export const isRich = (good: Good): good is Rich => good in RICHES;

/** Й23: цена клетки — столько единиц того, что она даёт [Н]. */
const LAND_UNITS = 5;

/** Й31: доля выручки за сырьё с купленной земли при нулевых отношениях, в процентах [Н]; отношения добавляют ещё половину себя. */
export const PROFIT_SHARE = 50;

/** Й22, Й23: за сколько продаётся клетка с этим товаром; null — не продаётся: еда и лошади. */
export function landPrice(good: Good): number | null {
  if (isRich(good)) return LAND_UNITS * RICHES[good];
  return isTradeGood(good) && good !== 'horses' ? LAND_UNITS * START_PRICE[good] : null;
}
