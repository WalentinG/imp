// Хозяйство: еда, люди, стройка, производство и торговля («Стратегии для ботов», раздел 2).
import type { Game, Order, PowerId } from '@imp/rules';
import { LUXURIES, type Good, type TradeGood } from '@imp/rules/content';
import { bidLimit } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { haul, tradeRoom } from './haul.ts';
import { deals } from './market.ts';
import { atLeast } from './muster.ts';
import { eatersOf, rich, shelf, tec, trd } from './parts.ts';
import { foodIncome, works } from './works.ts';

/** Что бот не продаёт и пополняет всегда: материалы на стройку и ткань на одного крестьянина. */
const KEEP: Lots = { lumber: 8, castIron: 8, cloth: 2 };
/** То же у богатого: запас на четвёртый уровень клетки, форт, полк и отряд. */
const STORE: Lots = { lumber: 16, castIron: 16, cloth: 4, bronze: 6, paper: 3 };

/** Под скольких новых рабочих сразу делать ткань: каждый окупает её за несколько ходов. */
const GROW = 3;

/**
 * `game` — партия после найма и постройки этого хода, `recruits` — сколько едоков они прибавят;
 * `goal` — сколько чего держать на полк, корабль и форт: этого бот не продаёт, а недостающее делает и покупает раньше прочего.
 */
export function economy(game: Game, power: PowerId, recruits: number, goal: Lots): Order[] {
  const own = shelf(game, power);
  const { prices } = trd(game);
  // Нанятые уже не крестьяне, но едят: каждый сменил место за столом.
  const spare = foodIncome(game, power) - eatersOf(game, power) - recruits;
  // Чего не хватает: ткани на новых рабочих, потом на полк, корабль и форт, потом запаса.
  // Богатому выручка не нужна: трюмы — под то, из чего он строит, и ничего на продажу.
  const wealthy = rich(game, power);
  const hold = atLeast(goal, wealthy ? STORE : KEEP);
  const grow = spare > 0 ? 2 * Math.min(spare, GROW) : 0;
  // Роскошь — первой: без неё обученный не даёт труда вовсе (Е10, Ъ50).
  const wants: Record<string, number> = {};
  for (const [good, n] of [...LUXURIES.map((good) => [good, goal[good] ?? 0]), ['cloth', grow + (goal.cloth ?? 0)], ...Object.entries(goal), ...Object.entries(hold)] as [TradeGood, number][])
    if (n > own[good]) wants[good] = Math.max(n - own[good], wants[good] ?? 0);
  const { plan, ...trade } = deals(game, power, wants, !wealthy, tradeRoom(game, power));

  // Сырьё — раньше готового: готовое почти никто не продаёт.
  const bids: Record<string, number> = {};
  // Ъ17: заявок — на столько, сколько есть в казне. Ъ50: и в трюмах, что остались после груза по воде, — по своей очереди; лишнее правила срезали бы в очереди товаров (Т2), где сырьё роскоши почти последнее.
  let [money, room] = [own.money, tradeRoom(game, power)];
  for (const [good, n] of [...Object.entries({ horses: wants.horses ?? 0 }), ...Object.entries(trade.bids), ...Object.entries(wants)] as [TradeGood, number][]) {
    const count = Math.min(room, n, Math.floor(money / prices[good]));
    if (count <= 0 || good in bids || Object.keys(bids).length >= bidLimit(tec(game), power)) continue;
    bids[good] = count;
    money -= count * prices[good];
    room -= count;
  }
  const offers = Object.entries((wealthy ? {} : trade.offers) as Record<string, number>)
    .filter(([good]) => !(good in wants) && !(good in bids))
    .map(([good, n]) => [good, Math.min(n, own[good as Good] - (hold[good as TradeGood] ?? 0))] as const)
    .filter(([, n]) => n > 0);

  return [
    { power, order: 'produce', plan },
    { power, order: 'trade', bids, offers: Object.fromEntries(offers) },
    ...haul(game, power),
    ...works(game, power, spare <= 2),
    ...(spare > 0 && own.cloth >= 2 ? [{ power, order: 'recruit', count: Math.min(spare, Math.floor(own.cloth / 2)) }] : []),
  ];
}
