// Бот: хозяин, воин, адмирал, союзник и дипломат в одном. Чистая функция, без памяти и случайности (Ъ2), без имён стран (Ъ8).
import type { Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import { PLAIN } from '../character.ts';
import type { Bot } from '../type.ts';
import { economy } from './economy.ts';
import { defences, embassies, embassyCost } from './embassy.ts';
import { unions } from './empire.ts';
import { fortGoal } from './forts.ts';
import { atLeast, regiment, regimentGoal, ship } from './muster.ts';
import { sails, scout, scoutFor, withoutShip } from './overseas.ts';
import { powersOf, spend } from './parts.ts';
import { pledges } from './pledge.ts';
import { study } from './science.ts';
import { warfare } from './war.ts';

/** Своя война и ответ на вызов одному врагу в один ход — один приказ. */
const unique = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'war' || orders.findIndex((x) => x.order === 'war' && x.to === o.to) === i);

export const bot: Bot = (game, power, character = PLAIN) => {
  if (!powersOf(game).includes(power)) return [];
  // Полк и корабль оплачиваются раньше хозяйства: ему остаётся то, что после них.
  const kind = regiment(game, power);
  const armed = kind ? spend(game, power, REGIMENTS[kind].cost, 1) : game;
  const { build, goal } = ship(armed, power, kind ? 1 : 0, character);
  const left = build ? spend(armed, power, SHIPS[build].cost, 1) : armed;
  // Наука и представительства — из казны; на сырьё остаётся то, что после них: в долг бот не берёт (Ъ17).
  // Кто зовёт племена в колонии, платит за это раньше науки: иначе до денег на подарки дело доходит к концу партии.
  const early = character.tribes > 0 && sails(game, character) ? embassies(left, power, character) : null;
  const science = study(early ? spend(game, power, { money: embassyCost(game, power, early) }) : game, power, character);
  const taught = spend(left, power, { money: science.cost });
  const abroad = early ?? embassies(taught, power, character);
  const household = economy(spend(taught, power, { money: embassyCost(game, power, abroad) }), power, Number(!!kind) + Number(!!build), atLeast(atLeast(goal, regimentGoal(left, power)), fortGoal(left, power)));
  // Чугуна на стройку и на улучшение полка сразу может не хватить: полк ждёт.
  const explorer = scoutFor(game, power, character);
  const building = household.some((o) => ['improve', 'road', 'fort'].includes(o.order));
  return unique([
    ...(kind ? [{ power, order: 'enlist', kind, count: 1 }] : []),
    ...(build ? [{ power, order: 'build', kind: build, count: 1 }] : []),
    ...household,
    ...science.orders,
    ...pledges(game, power),
    ...unions(game, power),
    ...defences(game, power),
    ...warfare(explorer ? withoutShip(game, explorer) : game, power, building ? null : left, character),
    ...(explorer ? scout(game, power, explorer) : []),
    ...abroad,
  ]);
};
