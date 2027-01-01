// Верфь (Ъ142): как набрать материалов на боевой корабль. Бронзу полки и пушки забирают раньше, чем её наберётся на корабль, а медь с оловом не влезают в три заявки рынка рядом с шерстью и лесом.
import type { Game, Order, PowerId } from '@imp/rules';
import { RECIPES, REGIMENTS, SHIPS, type Bundle, type Good, type RecipeId, type ShipKind } from '@imp/rules/content';
import { bidLimit } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { due, harbour, naval } from './armada.ts';
import { settles } from './estates.ts';
import { young } from './growth.ts';
import { tradeRoom } from './haul.ts';
import { affords, labor, regimentsOf, shelf, spend, tec, trd } from './parts.ts';
import { FLOOR, RESERVE } from './purse.ts';

const missing = (game: Game, power: PowerId, kind: ShipKind, good: Good): number => Math.max(0, ((SHIPS[kind].cost as Bundle)[good] ?? 0) - shelf(game, power)[good]);

/** Ъ142: пушек — столько от полков, не меньше: без них не взять форт (Ч9), и бронза сперва идёт на них. */
const GUNS = 1 / 4;
const armed = (game: Game, power: PowerId): boolean => {
  const army = regimentsOf(game, power);
  return army.filter((r) => REGIMENTS[r.kind].arm.endsWith('Artillery')).length >= GUNS * army.length;
};

/** Ъ142: материалы, которые полкам не дают, пока державе пора строить корабль: полк берут из остального. */
export function keel(game: Game, power: PowerId, character: Character): Bundle {
  const kind = due(game, power, character);
  if (!kind || !armed(game, power)) return {};
  const { bronze = 0, lumber = 0 }: Bundle = SHIPS[kind].cost;
  const own = shelf(game, power);
  return { bronze: Math.min(own.bronze, bronze), lumber: Math.min(own.lumber, lumber) };
}

/** Ъ142: материалы собраны — полк этого хода ждёт: место за столом — команде. */
export function berth(game: Game, power: PowerId, character: Character): boolean {
  const kind = due(game, power, character);
  return kind !== null && armed(game, power) && affords(game, power, SHIPS[kind].cost);
}

/** Что любитель флота просит у хозяйства (Ъ189): материалы корабля и сколько меди и олова держать впрок. */
export interface Yard {
  readonly hull: Bundle;
  readonly ore: number;
  /** Ниже такой казны медь и олово не покупают. */
  readonly floor: number;
}
export const NO_YARD: Yard = { hull: {}, ore: 0, floor: FLOOR };
const ORE = 6;

/** Ъ189: любителю флота корабль нужен раньше полка; прочим — в свою очередь (Ъ142), и у них здесь пусто. Кто зовёт племена в колонии (Ъ45), у того подарки раньше флота. */
export function yardOf(game: Game, power: PowerId, character: Character): Yard {
  if (!naval(character) || !harbour(game, power)) return NO_YARD;
  const kind = due(game, power, character);
  return { hull: kind ? SHIPS[kind].cost : {}, ore: ORE, floor: settles(game, character) ? RESERVE : 0 };
}

/** Ъ189: партия, в которой на верфь уже отложено: бронза — сразу, доски и ткань — когда бронза собрана: раньше они нужнее стройке. */
export function laidUp(game: Game, power: PowerId, hull: Bundle): Game {
  const own = shelf(game, power);
  const ready = own.bronze >= (hull.bronze ?? 0);
  return spend(game, power, Object.fromEntries(Object.entries(hull).filter(([good]) => ready || good === 'bronze').map(([good, n]) => [good, Math.min(n!, Math.max(0, own[good as Good]))])));
}

/** Ъ189: бронза на корабль уже есть — место за столом держат: не то его займёт рабочий. */
export const seated = (game: Game, power: PowerId, { hull }: Yard): boolean => !!hull.bronze && shelf(game, power).bronze >= hull.bronze;

/** Меди и олова за ход — не больше: остальные трюмы торгуют и возят хозяйству. */
const LOAD = 3;

/** Ъ142: заявки на медь и олово под бронзу корабля: наравне со своим срочным хозяйства, пока в казне больше $300, у малой державы — $600: ей деньги нужнее на рост. Место им уступают последние заявки, трюмы — самая большая. */
function ordered(game: Game, power: PowerId, lack: number, trade: Order, floor: number): Order {
  const own = shelf(game, power);
  const { prices } = trd(game);
  const plan = trade.bids as Record<string, number>;
  const taken = Object.values(plan).reduce((sum, n) => sum + n, 0);
  const room = Math.max(taken, tradeRoom(game, power));
  const short = (['copper', 'tin'] as const).filter((good) => own[good] < lack);
  // Малая держава растёт: у неё верфь берёт только свободные трюмы и заявки.
  if (young(game, power) && (room - taken < short.length || Object.keys(plan).length + short.length > bidLimit(tec(game), power))) return trade;
  const purse = own.money - floor;
  const most = Math.min(LOAD, Math.floor((young(game, power) ? room - taken : room) / Math.max(1, short.length)), Math.floor(purse / short.reduce((sum, good) => sum + prices[good], 1)));
  if (!short.length || most <= 0) return trade;
  const extra = short.map((good) => [good, Math.min(most, lack - own[good])] as const);
  const mine = (good: string): boolean => short.some((name) => name === good);
  const bids: Record<string, number> = Object.fromEntries([...Object.entries(plan).filter(([good]) => !mine(good)).slice(0, Math.max(0, bidLimit(tec(game), power) - extra.length)), ...extra]);
  // Лишнее сверх трюмов правила срезали бы в очереди товаров (Т2), где медь и олово почти последние.
  for (let over = Object.values(bids).reduce((sum, n) => sum + n, 0) - room; over > 0; over--) {
    const [big] = Object.entries(bids).filter(([good]) => !mine(good)).sort((x, y) => y[1] - x[1])[0]!;
    bids[big]!--;
    if (!bids[big]) delete bids[big];
  }
  return { ...trade, bids, offers: Object.fromEntries(Object.entries(trade.offers as Record<string, number>).filter(([good]) => !(good in bids))) };
}

/** Ъ142: сырьё на бронзу лежит, а труд ушёл на другое — одну бронзу за ход делают вместо одного изделия, которого в плане больше всего; у малой державы — только свободным трудом. */
function cast(game: Game, power: PowerId, produce: Order): Order {
  const own = shelf(game, power);
  const plan = { ...(produce.plan as Record<string, number>) };
  if (plan.bronze || own.copper < 1 || own.tin < 1) return produce;
  const work = Object.entries(plan).reduce((sum, [id, n]) => sum + n * RECIPES[id as RecipeId].labor, 0);
  if (work + RECIPES.bronze.labor > labor(game, power)) {
    if (young(game, power)) return produce;
    const big = Object.entries(plan).filter(([id]) => RECIPES[id as RecipeId].labor >= RECIPES.bronze.labor).sort((x, y) => y[1] - x[1])[0];
    if (!big) return produce;
    plan[big[0]] = big[1] - 1;
    if (!plan[big[0]]) delete plan[big[0]];
  }
  return { ...produce, plan: { ...plan, bronze: 1 } };
}

/** Ъ142: приказы хозяйства, в которых верфь получила своё: сырьё и труд на бронзу корабля, а его материалы не на продажу. */
export function supplied(game: Game, power: PowerId, character: Character, orders: readonly Order[]): Order[] {
  const kind = naval(character) ? null : due(game, power, character);
  // Ъ70: на мели материалы корабля продают вместе с прочим.
  if (!kind || shelf(game, power).money < FLOOR) return [...orders];
  const lack = missing(game, power, kind, 'bronze');
  // Кто зовёт племена в колонии (Ъ45), у того подарки раньше флота: медь — только сверх запаса.
  const floor = settles(game, character) ? RESERVE : young(game, power) ? 2 * FLOOR : FLOOR;
  // Материалы корабля не продают, пока их не хватает.
  const kept = (o: Order): Order => ({ ...o, offers: Object.fromEntries(Object.entries(o.offers as Record<string, number>).filter(([good]) => !((good === 'bronze' || good === 'lumber') && missing(game, power, kind, good)))) });
  return orders.map((o) => (o.order === 'trade' ? (lack ? ordered(game, power, lack, kept(o), floor) : kept(o)) : o.order === 'produce' && lack ? cast(game, power, o) : o));
}
