// «Рынок»: можно ли поставить такую сделку и коротко почему нет. Сверх `checkDeal` — склад и казна одни на все приказы хода: в минус рынок их не уводит. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { TradeGood } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { checkDeal, dealOf, trade } from './tradeOrders.ts';

/** Причины движка и рынка — двумя словами, для строки товара. */
const SHORT: readonly (readonly [RegExp, string])[] = [
  [/^заявок больше/, 'заявок больше нет'],
  [/^на складе нет/, 'больше нет на складе'],
  [/трюм/, 'трюмы заняты'],
];

/** Пусто — можно. Убавить прежнюю сделку можно всегда. */
export function refusal(seen: Game, draft: Draft, me: PowerId, good: TradeGood, to: number): string {
  const verdict = checkDeal(seen, draft, me, good, to);
  if (!verdict.ok) return SHORT.find(([like]) => like.test(verdict.reason))?.[1] ?? verdict.reason;
  const now = dealOf(seen, draft, me, good);
  const more = (side: 1 | -1): number => Math.max(0, to * side) - Math.max(0, now * side);
  if (more(-1) > 0 && more(-1) > leftOf(seen, draft, me, good)) return 'остальное нужно самим';
  if (more(1) > 0 && more(1) * trade(seen).prices[good] > leftOf(seen, draft, me, 'money')) return 'не хватит денег';
  return '';
}
