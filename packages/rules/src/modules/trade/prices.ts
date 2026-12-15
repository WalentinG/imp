// Движение мировой цены (Ц3–Ц5).

import { PRICE_LIMITS, PRICE_STEP, START_PRICE, type TradeGood } from '../../content/index.ts';

/** Цена следующего хода: шаг вверх или вниз, в пределах Ц5. */
export function nextPrice(good: TradeGood, price: number, demand: number, supply: number): number {
  const start = START_PRICE[good];
  const moved = price + Math.sign(demand - supply) * Math.round(start * PRICE_STEP);
  return Math.min(start * PRICE_LIMITS.max, Math.max(start * PRICE_LIMITS.min, moved));
}
