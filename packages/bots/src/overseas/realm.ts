// Хозяйство державы за ход, общее для колонизатора и воина: кого нанять, что сделать, куда послать отряды дома и каракку.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, REGIMENTS, SHIPS, type Bundle, type Good, type RegimentKind } from '@imp/rules/content';
import type { Unit } from '@imp/rules/modules/civilians';
import { holdsOf } from '@imp/rules/modules/navy';
import type { StockState } from '@imp/rules/modules/stock';
import type { Lots } from '@imp/rules/modules/trade';
import { affords, ind, isMerchant, labor, nav, shelf, shipsOf, spend } from '../first/parts.ts';
import { SHIPPED, cargo } from './cargo.ts';
import { crewOf } from './crew.ts';
import { explore } from './estates.ts';
import { household, spareFood, without } from './market.ts';
import { scout, scouting, scoutOf } from './scout.ts';
import { homeWorks, idle, ironFound, prospect } from './works.ts';

/** С этого хода каракка ищет Новый Свет. */
const SAIL = 8;
/** Крестьян, которых не отдают ни в полки, ни на корабли. */
const HANDS = 4;
/** Чугун, который полк не трогает: он нужнее рудникам. */
const SPARE_IRON = 4;

export interface Realm {
  readonly orders: Order[];
  /** Партия, какой её видят остальные решения хода: без материалов, которые ушли в полк или корабль или отложены на него. */
  readonly left: Game;
}

/** Старатель: сперва железо дома, потом Новый Свет, потом остальная руда. */
function explorer(game: Game, power: PowerId, unit: Unit): Order[] {
  const home = prospect(game, power, unit);
  return home.length && !ironFound(game, power) ? home : (explore(game, power, unit) ?? home);
}

/** Партия, где этих материалов на складе как будто нет. */
const withhold = (game: Game, power: PowerId, cost: Bundle): Game => {
  const own = shelf(game, power);
  const less = Object.fromEntries(Object.entries(cost).map(([good, n]) => [good, Math.max(0, own[good as Good] - n!)]));
  return { ...game, state: { ...game.state, modules: { ...game.state.modules, stock: { ...(game.state.modules.stock as StockState), [power]: { ...own, ...less } } } } };
};

/** `regiment` — какой полк нужен сейчас, null — никакой; `ships` — сколько держать купцов; `keep` — запасы склада. */
export function realm(game: Game, power: PowerId, regiment: RegimentKind | null, ships: number, keep: Lots): Realm {
  const orders: Order[] = [];
  const take = (order: Order, cost: Parameters<typeof spend>[2]): void => {
    orders.push(order);
    left = spend(left, power, cost);
  };
  let left = game;
  const spare = spareFood(game, power);
  // Корабль ест, но везёт втрое больше: еда, которая ждёт трюмов, — тоже повод строить.
  const short = (spare > 0 || shippedFood(game, power) > holdsOf(nav(game), power)) && shipsOf(game, power).filter(isMerchant).length < ships;
  if (ind(game).workers[power]!.peasant.total > HANDS) {
    const iron = regiment && 'castIron' in REGIMENTS[regiment].cost;
    if (spare > 0 && regiment && affords(game, power, REGIMENTS[regiment].cost) && (!iron || shelf(game, power).castIron > SPARE_IRON)) take({ power, order: 'enlist', kind: regiment, count: 1 }, REGIMENTS[regiment].cost);
    else if (short && affords(game, power, SHIPS.carrack.cost)) take({ power, order: 'build', kind: 'carrack', count: 1 }, SHIPS.carrack.cost);
  }
  // На корабль копят: стройкам достаётся только лишнее.
  const saving = !orders.length && short;
  const rest = saving ? withhold(left, power, SHIPS.carrack.cost) : left;
  orders.push(...household(left, power, orders.length, saving ? { lumber: SHIPS.carrack.cost.lumber + (keep.lumber ?? 0), ...without(keep, 'lumber') } : keep));
  orders.push(...homeWorks(rest, power, crewOf(game, power, 'builder').home, crewOf(game, power, 'engineer').home, spare <= 2));
  for (const unit of idle(game, power, 'explorer')) orders.push(...explorer(game, power, unit));
  const ship = scoutOf(game, power);
  if (ship && game.state.turn >= SAIL && scouting(game, power)) orders.push(...scout(game, power, ship));
  return { orders, left: rest };
}

/** Еда, которая ждёт трюмов в портах державы. */
const shippedFood = (game: Game, power: PowerId): number => {
  const waiting = cargo(game, power);
  return FOODS.reduce((sum, food) => sum + Math.min(SHIPPED, waiting[food] ?? 0), 0);
};

/** Купцов столько, чтобы трюмы возили сырьё на весь труд и еду из дальних областей. */
export const fleetFor = (game: Game, power: PowerId): number => Math.max(2, Math.ceil((labor(game, power) + shippedFood(game, power)) / SHIPS.carrack.holds));
