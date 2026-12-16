// Версия 1, копия папки bot на момент приёмки 10а; не меняется (Ъ38). Описание — в её файлах.
// Бот: хозяин, воин, адмирал, союзник и дипломат в одном. Чистая функция, без памяти и случайности (Ъ2), без имён стран (Ъ8).
import type { Order } from '@imp/rules';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import type { Bot } from '../type.ts';
import { economy } from './economy.ts';
import { defences, embassies } from './embassy.ts';
import { gunNeeds, regiment, ship } from './muster.ts';
import { powersOf, shelf, spend } from './parts.ts';
import { pledges } from './pledge.ts';
import { study } from './science.ts';
import { warfare } from './war.ts';

/** Чугуна, с которым одного полка не жалко улучшить. */
const SPARE_IRON = 3;

/** Своя война и ответ на вызов одному врагу в один ход — один приказ. */
const unique = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'war' || orders.findIndex((x) => x.order === 'war' && x.to === o.to) === i);

export const bot: Bot = (game, power) => {
  if (!powersOf(game).includes(power)) return [];
  // Полк и корабль оплачиваются раньше хозяйства: ему остаётся то, что после них.
  const kind = regiment(game, power);
  const armed = kind ? spend(game, power, REGIMENTS[kind].cost) : game;
  const { build, needs } = ship(armed, power, kind ? 1 : 0);
  const left = build ? spend(armed, power, SHIPS[build].cost) : armed;
  const household = economy(left, power, Number(!!kind) + Number(!!build), { ...needs, ...gunNeeds(left, power) });
  // Чугуна на стройку и на улучшение полка сразу может не хватить: полк ждёт.
  const building = household.some((o) => o.order === 'improve' || o.order === 'road');
  return unique([
    ...(kind ? [{ power, order: 'enlist', kind, count: 1 }] : []),
    ...(build ? [{ power, order: 'build', kind: build, count: 1 }] : []),
    ...household,
    ...study(game, power),
    ...pledges(game, power),
    ...defences(game, power),
    ...warfare(game, power, !building && shelf(left, power).castIron >= SPARE_IRON),
    ...embassies(game, power),
  ]);
};
