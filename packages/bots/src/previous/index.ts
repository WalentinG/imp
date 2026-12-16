// Версия 2, копия папки bot на момент приёмки 10б; заменяется, когда принят новый бот (Ъ38). Описание — в её файлах.
// Бот: хозяин, воин, адмирал, союзник и дипломат в одном. Чистая функция, без памяти и случайности (Ъ2), без имён стран (Ъ8).
import type { Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import type { Bot } from '../type.ts';
import { economy } from './economy.ts';
import { defences, embassies, embassyCost } from './embassy.ts';
import { unions } from './empire.ts';
import { fortGoal } from './forts.ts';
import { atLeast, regiment, regimentGoal, ship } from './muster.ts';
import { powersOf, spend } from './parts.ts';
import { pledges } from './pledge.ts';
import { study } from './science.ts';
import { warfare } from './war.ts';

/** Своя война и ответ на вызов одному врагу в один ход — один приказ. */
const unique = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'war' || orders.findIndex((x) => x.order === 'war' && x.to === o.to) === i);

export const bot: Bot = (game, power) => {
  if (!powersOf(game).includes(power)) return [];
  // Полк и корабль оплачиваются раньше хозяйства: ему остаётся то, что после них.
  const kind = regiment(game, power);
  const armed = kind ? spend(game, power, REGIMENTS[kind].cost, 1) : game;
  const { build, goal } = ship(armed, power, kind ? 1 : 0);
  const left = build ? spend(armed, power, SHIPS[build].cost, 1) : armed;
  // Наука и представительства — из казны; на сырьё остаётся то, что после них: в долг бот не берёт (Ъ17).
  const science = study(game, power);
  const taught = spend(left, power, { money: science.cost });
  const abroad = embassies(taught, power);
  const household = economy(spend(taught, power, { money: embassyCost(game, power, abroad) }), power, Number(!!kind) + Number(!!build), atLeast(atLeast(goal, regimentGoal(left, power)), fortGoal(left, power)));
  // Чугуна на стройку и на улучшение полка сразу может не хватить: полк ждёт.
  const building = household.some((o) => ['improve', 'road', 'fort'].includes(o.order));
  return unique([
    ...(kind ? [{ power, order: 'enlist', kind, count: 1 }] : []),
    ...(build ? [{ power, order: 'build', kind: build, count: 1 }] : []),
    ...household,
    ...science.orders,
    ...pledges(game, power),
    ...unions(game, power),
    ...defences(game, power),
    ...warfare(game, power, building ? null : left),
    ...abroad,
  ]);
};
