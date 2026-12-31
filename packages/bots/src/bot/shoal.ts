// Ъ131: казна на мели. Без денег не бьют (Ч29), а выручку дают только торги: пока все трюмы везут груз из-за моря, большая держава с сорока полками стоит без гроша до конца партии.
import type { Game, Order, PowerId } from '@imp/rules';
import type { Bundle, Good, TradeGood } from '@imp/rules/content';
import { holdsOf } from '@imp/rules/modules/navy';
import { splitOf } from './haul.ts';
import { islander, nav, shelf, trd } from './parts.ts';

/** С такой казной держава на мели: нет денег и на удар тремя полками нового вида. */
const AGROUND = 300;
/** Остров живёт из-за моря, ему груз дороже торгов — пока есть хоть что-то: без гроша он стоит до конца партии. */
const DRY = 50;
/** Столько трюмов груз уступает торгам. */
const STALLS = 6;
/** Чем торгуют: товар → сколько его оставить себе. */
const WARES: Readonly<Partial<Record<TradeGood, number>>> = { bronze: 4, steel: 4, castIron: 8, cloth: 6, lumber: 8, copper: 8, tin: 8, coal: 8, iron: 8, wool: 8, horses: 4, timber: 8 };

/** Приказы хозяйства, поправленные на мели (`money` — вся казна, и отложенное на поход): груз по воде уступает торгам несколько трюмов — с конца своей очереди, — и на продажу идёт лишнее. */
export function afloat(game: Game, power: PowerId, money: number, orders: readonly Order[]): Order[] {
  const own = shelf(game, power);
  const room = Math.min(STALLS, holdsOf(nav(game), power));
  if (money >= AGROUND || !room || (islander(game, power) && money >= DRY)) return [...orders];
  const { prices } = trd(game);
  const trade = orders.find((o) => o.order === 'trade');
  const bids = (trade?.bids ?? {}) as Bundle;
  const extra = (Object.entries(WARES) as [TradeGood, number][])
    .map(([good, keep]) => [good, Math.min(room, own[good] - keep)] as const)
    .filter(([good, n]) => n > 0 && !(good in bids))
    .sort((a, b) => b[1] * prices[b[0]] - a[1] * prices[a[0]]);
  if (!extra.length) return [...orders];
  const offers = { ...Object.fromEntries(extra), ...(trade?.offers as Bundle | undefined) };
  // Еда грузится первой и уступает последней.
  const split = Object.entries(splitOf(game, power)) as [Good, number][];
  let over = split.reduce((sum, [, n]) => sum + n, 0) + room - holdsOf(nav(game), power);
  const cut = split.reverse().map(([good, n]) => { const less = Math.min(n, Math.max(0, over)); over -= less; return [good, n - less] as const; }).filter(([, n]) => n > 0).reverse();
  return [
    ...orders.filter((o) => o.order !== 'trade' && o.order !== 'holds'),
    { power, order: 'trade', bids, offers },
    { power, order: 'holds', split: Object.fromEntries(cut) },
  ];
}
