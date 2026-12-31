// Рост (Ъ55, Ъ57): сколько ещё едоков держава прокормит и мала ли она ещё. Рабочие, полки и корабли едят из одной еды, поэтому считаются вместе.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, WORKERS } from '@imp/rules/content';
import { eatersOf, islander, regimentsOf, shelf, workersOf } from './parts.ts';
import { foodIncome } from './works.ts';

/** На столько ходов должно хватать запаса еды при нынешней нехватке: за это время строитель поднимет поля. */
const LARDER = 20;
/** С таким числом рабочих держава уже не мала. */
const GROWN = 8;

export const foodStock = (game: Game, power: PowerId): number => FOODS.reduce((sum, food) => sum + shelf(game, power)[food], 0);

/** Ъ110: столько прихода бот не раздаёт никому: нанятый впритык голодает при первой же заминке, гибнет, и его нанимают снова. */
const SPARE = 1;

/** Ъ55: скольких едоков ещё прокормят приход и запас; отрицательное — кормить нечем уже нынешних. */
export const fedBy = (game: Game, power: PowerId): number => foodIncome(game, power) + Math.floor(foodStock(game, power) / LARDER) - eatersOf(game, power);

/** Ъ122: полков больше такой доли рабочих — и следующий полк, пока есть ткань на рабочего, ждёт, чтобы еды хватило и ему: труд даёт рост, а полк только ест. */
const ARMY = 3 / 4;

/** Ъ110, Ъ122: скольких можно нанять сверх одного: полк и корабль берут, только если после найма еды хватает всем. Ноль — можно ровно одного. */
export function foodRoom(game: Game, power: PowerId): number {
  // Рабочего в этот ход наймут, если есть ткань; нет её — еда полку нужнее, чем складу.
  const heavy = regimentsOf(game, power).length >= ARMY * workersOf(game, power) && shelf(game, power).cloth >= WORKERS.peasant.cost.cloth!;
  return fedBy(game, power) - SPARE - Number(heavy && !islander(game, power));
}

/** Ъ57: держава ещё мала — деньги и ткань людям, а не науке, подаркам и фортам. */
export const young = (game: Game, power: PowerId): boolean => workersOf(game, power) < GROWN;
