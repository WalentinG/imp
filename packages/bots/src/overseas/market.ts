// Хозяйство: еда, люди, производство и торговля. Что делать и чем торговать, считает первая версия бота; здесь — запасы и покупки.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, type Good } from '@imp/rules/content';
import { holdsOf } from '@imp/rules/modules/navy';
import { bidLimit } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import type { TransportState } from '@imp/rules/modules/transport';
import { eatersOf, labor, nav, shelf, tec } from '../first/parts.ts';
import { SHIPPED, cargo, foodIncome } from './cargo.ts';
import { industry } from './industry.ts';

/** Сколько ещё едоков прокормит приход еды. */
export const spareFood = (game: Game, power: PowerId): number => foodIncome(game, power) - eatersOf(game, power);

/** На столько рабочих вперёд бот копит ткань. */
const GROWTH = 2;
export const without = (lots: Lots, good: keyof Lots): Lots => Object.fromEntries(Object.entries(lots).filter(([name]) => name !== good));

/** Что покупается готовым раньше сырья: чего самому не сделать, а при полной казне — и остальное. */
const READY: readonly Good[] = ['horses', 'bronze', 'paper'];
const RICH_READY: readonly Good[] = ['lumber', 'cloth', 'castIron'];
const PLENTY = 3000;

/** Трюмы: сперва богатства, потом еда; остальное — торговле. */
function freight(game: Game, power: PowerId, holds: number): { order: Order[]; free: number } {
  const split: Partial<Record<Good, number>> = {};
  let free = holds;
  const put = (good: Good, n: number): void => {
    const count = Math.min(free, n);
    if (count > 0) split[good] = count;
    free -= Math.max(0, count);
  };
  const waiting = cargo(game, power);
  for (const good of ['diamonds', 'gems', 'gold', 'silver'] as const) put(good, waiting[good] ?? 0);
  for (const good of FOODS) put(good, Math.min(waiting[good] ?? 0, SHIPPED));
  // Трюм под пряности дешевле торгового: им — только лишние.
  put('spices', Math.min(waiting.spices ?? 0, free - labor(game, power)));
  const now = (game.state.modules.transport as TransportState).split[power];
  return { order: JSON.stringify(now) === JSON.stringify(split) ? [] : [{ power, order: 'holds', split }], free };
}

/** Заявки по важности, пока хватает трюмов: товары на торгах идут своим порядком, и лишняя заявка отняла бы место у нужной. */
function fit(wanted: readonly (readonly [Good, number])[], room: number, most: number): Lots {
  const bids: Partial<Record<Good, number>> = {};
  for (const [good, n] of wanted) {
    const count = Math.min(room, n);
    if (count <= 0 || Object.keys(bids).length >= most) continue;
    bids[good] = count;
    room -= count;
  }
  return bids as Lots;
}

/** `game` — партия после найма и построек хода, `recruits` — сколько едоков они прибавят; `keep` — чего держать на складе столько и докупать, первое важнее. */
export function household(game: Game, power: PowerId, recruits: number, keep: Lots): Order[] {
  const own = shelf(game, power);
  const holds = holdsOf(nav(game), power);
  const spare = spareFood(game, power) - recruits;
  // Ткань на новых рабочих — раньше всего остального: труда не хватает всегда.
  const stores: Lots = { cloth: (keep.cloth ?? 0) + 2 * Math.min(GROWTH, Math.max(0, spare)), ...without(keep, 'cloth') };
  const { plan, bids: raw, offers } = industry(game, power, stores);
  const ready = [...READY, ...(own.money > PLENTY ? RICH_READY : [])].map((good) => [good, (stores[good as keyof Lots] ?? 0) - own[good]] as const);
  const { order: split, free } = freight(game, power, holds);
  // Свой товар малой стране везёт держава сама: на него трюмы тоже нужны.
  const bids = fit([...ready, ...raw], Math.max(Math.ceil(free / 2), free - Object.values(offers).reduce((sum, n) => sum + n!, 0)), bidLimit(tec(game), power));
  return [
    ...split,
    { power, order: 'produce', plan },
    { power, order: 'trade', bids, offers: Object.fromEntries(Object.entries(offers).filter(([good]) => !(good in bids)).map(([good, n]) => [good, Math.min(n!, holds)] as const).filter(([, n]) => n > 0)) },
    ...(spare > 0 && own.cloth >= 2 ? [{ power, order: 'recruit', count: Math.min(spare, Math.floor(own.cloth / 2)) }] : []),
  ];
}
