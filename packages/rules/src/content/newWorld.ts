// Числа Нового Света. Источник: «Свод правил — новый свет», разделы 5 и 6.

import type { Bundle, Good, Ore } from './goods.ts';
import { NEW_WORLD_DEPOSITS } from './land.ts';
import { terrainOf, type Resource } from './terrain.ts';
import { START_PRICE, isTradeGood } from './trade.ts';

/** Й34: сколько долларов даёт единица богатства: пряности [М], остальные [И]. */
export const RICHES = Object.freeze({ spices: 50, silver: 100, gold: 200, gems: 300, diamonds: 400 }) satisfies Readonly<Partial<Record<Good, number>>>;
export type Rich = keyof typeof RICHES;
export const isRich = (good: Good): good is Rich => good in RICHES;

/** Й23: цена клетки — столько единиц того, что она даёт [Н]. */
const LAND_UNITS = 5;

/** Й34: приехавшие богатства — сразу деньги; остальной груз как был. */
export function cashed(cargo: Bundle): { readonly riches: Bundle; readonly money: number; readonly goods: Bundle } {
  const part = (rich: boolean): Bundle => Object.fromEntries((Object.entries(cargo) as [Good, number][]).filter(([good]) => isRich(good) === rich));
  const riches = part(true);
  return { riches, money: (Object.entries(riches) as [Rich, number][]).reduce((sum, [good, n]) => sum + n * RICHES[good], 0), goods: part(false) };
}

/** Й31: доля выручки за сырьё с купленной земли при нулевых отношениях, в процентах [Н]; отношения добавляют ещё половину себя. */
export const PROFIT_SHARE = 50;
/** Й39: в своей колонии прибыль как при таких отношениях — вся выручка [М]. */
export const COLONY_RELATION = 100;

/** Й22, Й23: за сколько продаётся клетка с этим товаром; null — не продаётся: еда и лошади. */
export function landPrice(good: Good): number | null {
  if (isRich(good)) return LAND_UNITS * RICHES[good];
  return isTradeGood(good) && good !== 'horses' ? LAND_UNITS * START_PRICE[good] : null;
}

/** Й15: чего ждать от клетки Нового Света: руда — по шансу и весам, а не по тому, что под землёй на самом деле. */
export function landWorth(code: string): number {
  const { resource, needsSurvey } = terrainOf(code);
  const priceOf = (good: Resource | Ore): number => (good in RICHES ? RICHES[good as Rich] : isTradeGood(good) ? START_PRICE[good] : 0);
  if (!needsSurvey) return resource ? priceOf(resource) : 0;
  const { chance, kinds } = NEW_WORLD_DEPOSITS[code]!;
  return (chance * kinds.reduce((sum, [ore, weight]) => sum + weight * priceOf(ore), 0)) / kinds.reduce((sum, [, weight]) => sum + weight, 0);
}
