// Хозяйство: еда, люди, стройка, производство и торговля («Стратегии для ботов», раздел 2).
import type { Game, Order, PowerId } from '@imp/rules';
import { MAX_BIDS, type Good } from '@imp/rules/content';
import { holdsOf } from '@imp/rules/modules/navy';
import type { Lots } from '@imp/rules/modules/trade';
import { deals } from './market.ts';
import { eatersOf, nav, shelf } from './parts.ts';
import { foodIncome, works } from './works.ts';

/** Что бот не продаёт и докупает, если меньше: материалы на стройку и ткань на одного крестьянина. */
const KEEP: Lots = { lumber: 8, castIron: 8, cloth: 2 };

/**
 * `game` — партия после найма и постройки этого хода, `recruits` — сколько едоков они прибавят;
 * `needs` — чего не хватает на корабль и пушку: их покупает раньше сырья и не продаёт.
 */
export function economy(game: Game, power: PowerId, recruits: number, needs: Lots): Order[] {
  const own = shelf(game, power);
  const holds = holdsOf(nav(game), power);
  // Нанятые уже не крестьяне, но едят: каждый сменил место за столом.
  const spare = foodIncome(game, power) - eatersOf(game, power) - recruits;
  const { plan, ...trade } = deals(game, power);

  const stores = Object.entries(KEEP).filter(([good]) => good !== 'cloth' || spare > 0).map(([good, keep]) => [good, keep! - own[good as Good]] as const);
  const wanted = new Map<string, number>();
  for (const [good, n] of [...stores, ...Object.entries(needs), ...Object.entries(trade.bids)] as [string, number][]) {
    // Все купцы в море — трюмов нет, и заявок тоже.
    const count = Math.min(holds, Math.max(n, wanted.get(good) ?? 0));
    if (count > 0) wanted.set(good, count);
  }
  const bids = Object.fromEntries([...wanted].slice(0, MAX_BIDS));
  const offers = Object.entries(trade.offers as Record<string, number>)
    .filter(([good]) => !(good in needs) && !(good in bids))
    .map(([good, n]) => [good, Math.min(n, own[good as Good] - (KEEP[good as keyof Lots] ?? 0))] as const)
    .filter(([, n]) => n > 0);

  return [
    { power, order: 'produce', plan },
    { power, order: 'trade', bids, offers: Object.fromEntries(offers) },
    ...works(game, power, spare <= 2),
    ...(spare > 0 && own.cloth >= 2 ? [{ power, order: 'recruit', count: Math.min(spare, Math.floor(own.cloth / 2)) }] : []),
  ];
}
