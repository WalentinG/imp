// Откуда деньги: изделия со склада продаются на рынке. `quickSale` — что продать в этот ход, чтобы выручить больше всего. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import { TRADE_GOODS, type TradeGood } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { stockLeft } from './economyLimits.ts';
import { checkDeal, dealOf, freeHolds, lotsOf, trade, tradePlanOf, withDeal } from './tradeOrders.ts';

/** Сырьё нужно мастерским, лошади — полкам: их быстрая продажа не трогает. */
export const RAW: readonly TradeGood[] = ['wool', 'cotton', 'timber', 'iron', 'coal', 'copper', 'tin', 'sugarCane', 'tobacco', 'furs'];
const WARES = TRADE_GOODS.filter((good) => !RAW.includes(good) && good !== 'horses');

export interface Sale {
  /** Черновик с продажей поверх прежнего плана торговли. */
  readonly draft: Draft;
  /** Сколько добавит продажа по нынешним ценам. */
  readonly gain: number;
  /** Сколько выручит весь план продаж хода вместе с ней. */
  readonly total: number;
}

/**
 * Дорогие изделия первыми, пока есть свободные трюмы; склад — после всех приказов этого хода.
 * Покупку товара продажа не заменяет. Цена — нынешняя: движок продаст столько, сколько возьмут.
 */
export function quickSale(seen: Game, draft: Draft, me: PowerId): Sale {
  const { prices } = trade(seen);
  const left = new Map<string, number>(stockLeft(seen, draft, me));
  let free = freeHolds(seen, draft, me) - lotsOf(tradePlanOf(seen, draft, me));
  let next = draft;
  let gain = 0;
  for (const good of [...WARES].sort((a, b) => prices[b] - prices[a])) {
    const now = dealOf(seen, next, me, good);
    // Склад уже без продажи, что стоит в плане: добавить можно весь остаток.
    const more = Math.min(free, left.get(good) ?? 0);
    if (free <= 0 || now > 0 || more <= 0 || !checkDeal(seen, next, me, good, now - more).ok) continue;
    next = withDeal(seen, next, me, good, now - more);
    free -= more;
    gain += more * prices[good];
  }
  return { draft: next, gain, total: salesIncome(seen, next, me) };
}

/** Сколько выручит план продаж хода по нынешним ценам. План держится с прошлых ходов: чего на складе уже нет, того не продать. */
export function salesIncome(seen: Game, draft: Draft, me: PowerId): number {
  const prices = trade(seen).prices as Readonly<Record<string, number>>;
  const shelf = shelfOf(seen, me) as Readonly<Record<string, number>>;
  return Object.entries(tradePlanOf(seen, draft, me).offers).reduce((sum, [good, n]) => sum + Math.min(n, shelf[good] ?? 0) * (prices[good] ?? 0), 0);
}
