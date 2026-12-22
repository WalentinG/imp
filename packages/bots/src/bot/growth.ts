// Рост (Ъ55, Ъ57): сколько ещё едоков держава прокормит и мала ли она ещё. Рабочие, полки и корабли едят из одной еды, поэтому считаются вместе.
import type { Game, PowerId } from '@imp/rules';
import { FOODS } from '@imp/rules/content';
import { eatersOf, shelf, workersOf } from './parts.ts';
import { foodIncome } from './works.ts';

/** На столько ходов должно хватать запаса еды при нынешней нехватке: за это время строитель поднимет поля. */
const LARDER = 20;
/** С таким числом рабочих держава уже не мала. */
const GROWN = 8;

export const foodStock = (game: Game, power: PowerId): number => FOODS.reduce((sum, food) => sum + shelf(game, power)[food], 0);

/** Ъ55: скольких едоков ещё можно взять, считая приход и запас; отрицательное — кормить нечем уже нынешних. */
export const foodRoom = (game: Game, power: PowerId): number => foodIncome(game, power) + Math.floor(foodStock(game, power) / LARDER) - eatersOf(game, power);

/** Ъ57: держава ещё мала — деньги и ткань людям, а не науке, подаркам и фортам. */
export const young = (game: Game, power: PowerId): boolean => workersOf(game, power) < GROWN;
