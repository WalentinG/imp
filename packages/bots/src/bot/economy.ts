// Хозяйство: еда, люди, стройка, производство и торговля («Стратегии для ботов», раздел 2).
import type { Game, Order, PowerId } from '@imp/rules';
import { LUXURIES, RECIPES, SHIPS, type Good, type TradeGood } from '@imp/rules/content';
import { bidLimit } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { RAW, haul, tradeRoom, trader } from './haul.ts';
import { hands } from './hands.ts';
import { WAYOUT, lifeline, sealed, stranded } from './iron.ts';
import { deals } from './market.ts';
import { rails } from './rails.ts';
import { atLeast } from './muster.ts';
import { FLOOR, RESERVE } from './purse.ts';
import { isMerchant, rich, shelf, shipsOf, spend, tec, trd } from './parts.ts';
import { NO_YARD, laidUp, type Yard } from './shipyard.ts';
import { fedBy, young } from './growth.ts';
import { foodWorks, works, worksCost } from './works.ts';

/** Что бот не продаёт и пополняет всегда: материалы на стройку и ткань на одного крестьянина. */
const KEEP: Lots = { lumber: 8, castIron: 8, cloth: 2 };
/** То же у богатого: запас на четвёртый уровень клетки, форт, полк и отряд. */
const STORE: Lots = { lumber: 16, castIron: 16, cloth: 4, bronze: 6, paper: 3 };

/** Столько стали уходит на самое дорогое улучшение полка. */
const UPGRADE = 4;

/** Ъ115: сырья держит столько — труда на большее у него нет несколько ходов. */
const SURPLUS = 24;

/** Под скольких новых рабочих сразу делать ткань: каждый окупает её за несколько ходов. */
const GROW = 3;

/** Ъ65: это малая держава с деньгами не продаёт: из него полки, рабочие и стройки. */
const SAVED: readonly string[] = ['cloth', 'castIron', 'bronze'];

/** Ъ70: казна, ниже которой малая держава продаёт по одному материалу за ход; чем торгует и сколько оставляет себе. */
const POOR = 600;
const WARES = ['lumber', 'cloth', 'bronze'] as const;
const LEFT = 2;
/** На мели, с казной ниже этой, себе не оставляет ничего: доска стоит дороже сырья на пять изделий. */
const BROKE = 200;

/**
 * `game` — партия после найма и постройки этого хода, `recruits` — сколько едоков они прибавят;
 * `goal` — сколько чего держать на полк, корабль и форт: этого бот не продаёт, а недостающее делает и покупает раньше прочего.
 * `hull` — материалы корабля любителя флота (Ъ189): их делают и покупают первыми, на бронзу — до конца казны, и стройка их не берёт; `ore` — сколько меди и сколько олова он держит впрок;
 * `market` — сколько можно отдать за сырьё ради выгоды (Ъ51); своё бот покупает, пока в казне больше `FLOOR`, а малая держава — до конца (Ъ70).
 */
export function economy(whole: Game, power: PowerId, recruits: number, needs: Lots, market = Infinity, { hull, ore, floor: least }: Yard = NO_YARD): Order[] {
  // Ъ116: второй строитель — раньше прочих трат хозяйства; бумагу на него держат, как на полк.
  const crew2 = hands(whole, power);
  // Ъ120: путеец и рельсы — следом; сталь на них бот держит и делает сам.
  const track = rails(spend(whole, power, crew2.cost), power);
  const game = spend(spend(whole, power, crew2.cost), power, track.cost);
  const own = shelf(game, power);
  const { prices } = trd(game);
  // Нанятые уже не крестьяне, но едят: каждый сменил место за столом.
  const spare = fedBy(game, power) - recruits;
  // Ъ114: без трюмов дома нет ни выручки, ни сырья — каракка под торговлю раньше рабочего и раньше строек.
  // Ъ181: купец уже есть — последний чугун идёт на железо, а не на второго.
  const ship = sealed(game, power) && own.castIron <= WAYOUT && shipsOf(game, power).some(isMerchant) ? { build: false, goal: {} } : trader(game, power, spare);
  const goal = [crew2.goal, track.goal, ship.goal].reduce(atLeast, needs);
  const berthed = laidUp(game, power, hull);
  const docked = ship.build ? spend(berthed, power, SHIPS.carrack.cost, 1) : spend(berthed, power, Object.fromEntries(Object.entries(ship.goal).map(([good, n]) => [good, Math.min(n!, shelf(berthed, power)[good as Good])])));
  // Чего не хватает: ткани на новых рабочих, потом на полк, корабль и форт, потом запаса.
  // Богатому выручка не нужна: трюмы — под то, из чего он строит, и ничего на продажу.
  const wealthy = rich(game, power);
  // Ъ111: материалы на ближайший подъём еды — заявка строителя; пока кормить новых нечем, она раньше ткани, полка и корабля.
  const fields = foodWorks(game, power) as Lots;
  // Ъ189: любитель флота бронзу не продаёт.
  const hold = atLeast(atLeast(atLeast(goal, fields), wealthy ? STORE : KEEP), ore ? { bronze: ore } : {});
  const grow = spare > 0 ? 2 * Math.min(spare, GROW) : 0;
  // Роскошь — первой: без неё обученный не даёт труда вовсе (Е10, Ъ50).
  // Ъ51: на полк, корабль, форт, рабочих и роскошь бот тратит и запас, а запас материалов пополняет только сверх него.
  const wants: Record<string, number> = {};
  const urgent: Record<string, number> = {};
  const want = (into: Record<string, number>, good: TradeGood, n: number): void => {
    if (n > own[good]) into[good] = Math.max(n - own[good], into[good] ?? 0);
  };
  const people = [['cloth', grow + (goal.cloth ?? 0)], ...Object.entries(goal)];
  // Чугун раньше досок: леса у всех вдоволь, а железо и труд на чугун — нет.
  const food = Object.entries(fields).reverse();
  // Ъ181: в железной яме чугун — раньше всего.
  if (stranded(game, power)) { want(wants, 'castIron', WAYOUT); want(urgent, 'castIron', WAYOUT); }
  // Ъ189: меди и олова на недостающую бронзу; под них трюмы уступает груз из-за моря.
  const alloy = Object.keys(RECIPES.bronze.input) as TradeGood[];
  const lack = Math.max(0, (hull.bronze ?? 0) - own.bronze);
  const keep = alloy.reduce((sum, good) => sum + Math.max(0, lack - own[good]), 0);
  for (const [good, n] of [...(hull.bronze ? [['bronze', hull.bronze]] : []), ...Object.entries(hull), ...LUXURIES.map((good) => [good, goal[good] ?? 0]), ...(spare > 0 ? [...people, ...food] : [...food, ...people])] as [TradeGood, number][]) {
    want(wants, good, n);
    want(urgent, good, n);
  }
  for (const [good, n] of Object.entries(hold) as [TradeGood, number][]) want(wants, good, n);
  const { plan, ...trade } = deals(game, power, wants, !wealthy, tradeRoom(game, power, keep));

  // Сырьё — раньше готового: готовое почти никто не продаёт.
  const bids: Record<string, number> = {};
  // Ъ17: заявок — на столько, сколько есть в казне. Ъ50: и в трюмах, что остались после груза по воде, — по своей очереди; лишнее правила срезали бы в очереди товаров (Т2), где сырьё роскоши почти последнее.
  // Ъ51: своё срочное — пока в казне больше `FLOOR`, запас — пока больше `RESERVE`, сырьё ради выгоды — сверх того не больше `market`.
  let [spent, room, gain] = [0, tradeRoom(game, power, keep), market];
  const small = young(game, power);
  const last = small ? 0 : FLOOR;
  const tiers: [Record<string, number>, number, boolean][] = [[Object.fromEntries(lack ? alloy.map((good) => [good, trade.bids[good] ?? 0]) : []), least, false], [lifeline(game, power) as Record<string, number>, FLOOR, false], [{ horses: wants.horses ?? 0 }, last, false], [trade.bids, last, false], [urgent, last, false], [wants, RESERVE, false], [trade.profit, RESERVE, true], [Object.fromEntries(alloy.map((good) => [good, Math.max(0, ore - own[good])])), Math.max(FLOOR, least), false]];
  for (const [list, floor, extra] of tiers)
    for (const [good, n] of Object.entries(list) as [TradeGood, number][]) {
      const money = Math.min(own.money - spent - floor, extra ? gain : Infinity);
      const count = Math.min(room, n, Math.floor(money / prices[good]));
      if (count <= 0 || good in bids || Object.keys(bids).length >= bidLimit(tec(game), power)) continue;
      bids[good] = count;
      spent += count * prices[good];
      if (extra) gain -= count * prices[good];
      room -= count;
    }
  const saves = small && own.money > RESERVE;
  const offers: (readonly [string, number])[] = Object.entries((wealthy ? {} : trade.offers) as Record<string, number>)
    .filter(([good]) => !(good in wants) && !(good in bids) && !(saves && SAVED.includes(good)))
    .map(([good, n]) => [good, Math.min(n, own[good as Good] - (hold[good as TradeGood] ?? 0))] as const)
    .filter(([, n]) => n > 0);
  // Ъ115: сырьё сверх запаса — на продажу: у одного железо лежит сотнями, а другой стоит без чугуна. Продаёт и богатый.
  const selling = tradeRoom(game, power, keep);
  for (const good of [...RAW, 'horses'] as TradeGood[]) {
    const n = Math.min(selling, own[good] - SURPLUS);
    if (n > 0 && !(good in bids) && !offers.some(([name]) => name === good)) offers.push([good, n]);
  }
  // Ъ110: еда впритык, когда прокормить можно не больше одного нового: тогда поля раньше шерсти и руды.
  let built = works(docked, power, spare <= 1);
  const berth = ship.build || Object.keys(ship.goal).length ? SHIPS.carrack.cost.cloth! : 0;
  const crew = Math.max(0, Math.min(spare - Number(ship.build), Math.floor((own.cloth - berth) / 2)));
  // Ъ70: без денег не купить сырья, и труд стоит. Продаёт то, чего останется больше всего после строек и найма рабочих.
  // Без свободного трюма приказ о торговле отклонят.
  if (small && own.money < POOR && tradeRoom(game, power, keep) > 0) {
    // На мели стройки ждут: доска нужнее рынку.
    if (own.money < BROKE) built = built.filter((o) => !Object.keys(worksCost(game, [o])).length);
    const used = worksCost(game, built);
    const rest = (good: (typeof WARES)[number]): number => own[good] - (used[good] ?? 0) - (good === 'cloth' ? 2 * crew : 0);
    const [ware] = WARES.filter((good) => (good !== 'bronze' || !ore) && rest(good) > (own.money < BROKE ? 0 : LEFT) && !(good in bids)).sort((a, b) => rest(b) - rest(a));
    if (ware && !offers.some(([good]) => good === ware)) offers.push([ware, 1]);
  }

  // Улучшение полка платят раньше строек (Ш3), и бот его откладывает, только когда строит (index.ts): без стройки рельсы кладут с запасом стали на него.
  const building = built.some((o) => ['improve', 'road', 'fort'].includes(o.order));
  const laid = track.orders.filter((o) => o.order !== 'rail' || building || (own.steel >= UPGRADE && own.lumber >= 1));
  return [
    ...crew2.orders,
    ...laid,
    ...(ship.build ? [{ power, order: 'build', kind: 'carrack', count: 1 }] : []),
    { power, order: 'produce', plan },
    { power, order: 'trade', bids, offers: Object.fromEntries(offers) },
    ...haul(game, power, keep),
    ...built,
    ...(crew ? [{ power, order: 'recruit', count: crew }] : []),
  ];
}
