// Бот: хозяин, воин, адмирал, союзник и дипломат в одном. Чистая функция, без памяти и случайности (Ъ2), без имён стран (Ъ8).
import { seenBy, type Order } from '@imp/rules';
import { REGIMENTS, SHIPS, UNIT_COST, type RegimentKind } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { PLAIN } from '../character.ts';
import type { Bot } from '../type.ts';
import { economy } from './economy.ts';
import { defences, embassies, embassyCost } from './embassy.ts';
import { unions } from './empire.ts';
import { develop } from './crew.ts';
import { explore, landed, missing, purchase, settles } from './estates.ts';
import { fortGoal } from './forts.ts';
import { atLeast, refit, regiment, regimentGoal, ship, squad, times } from './muster.ts';
import { sails, scout, scoutFor, withoutShip } from './overseas.ts';
import { powersOf, rich, shelf, spend } from './parts.ts';
import { wanted } from './roster.ts';
import { dashing } from './race.ts';
import { pledges } from './pledge.ts';
import { budget } from './purse.ts';
import { afloat } from './shoal.ts';
import { berth, keel, supplied } from './shipyard.ts';
import { signsOf } from './stance.ts';
import { schooling, study } from './science.ts';
import { warChest, warfare } from './war.ts';
import { train, trainGoal } from './train.ts';
import { worksCost } from './works.ts';

/** Своя война и ответ на вызов одному врагу в один ход — один приказ. */
const unique = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'war' || orders.findIndex((x) => x.order === 'war' && x.to === o.to) === i);

/** Двое на одну клетку не идут: второй ждёт. */
const apart = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'move' || orders.findIndex((x) => x.order === 'move' && x.x === o.x && x.y === o.y) === i);

export const bot: Bot = (given, power, character = PLAIN) => {
  // Ъ4: чужие полки и области на закрытой земле меняют силу держав и цели войны, поэтому полную партию бот сперва видит своими глазами.
  const whole = newWorld(given.state.settings).size ? seenBy(given, power) : given;
  if (!powersOf(whole).includes(power)) return [];
  // Ъ77: деньги на поход отложены раньше всех трат; дальше их видит только война.
  const chest = warChest(whole, power, character);
  const game = chest ? spend(whole, power, { money: chest }) : whole;
  // Полк и корабль оплачиваются раньше хозяйства: ему остаётся то, что после них.
  // Ъ52: положение — одно на ход; в яме деньги и люди идут на выход из неё (Ъ54).
  const signs = signsOf(whole, power);
  const dash = !signs.length && dashing(game, power);
  // Ъ130: казна, которой не потратить на войну, в яме и в рывке не лежит: богатый платит науке и подаркам как обычно, если его столице ничто не грозит.
  const pit = signs.includes('capital') || ((signs.length > 0 || dash) && !rich(game, power));
  // Ъ81: кого нанять, считают один раз на ход.
  let order: readonly RegimentKind[] | undefined;
  const ranked = (): readonly RegimentKind[] => (order ??= wanted(whole, power));
  // Ъ142: бронза и доски на корабль — не полкам, ни новым, ни переделке; материалы собраны — полк ждёт корабля.
  const stocks = pit ? {} : keel(game, power, character);
  const launch = !pit && berth(game, power, character);
  const kind = launch ? null : regiment(Object.keys(stocks).length ? spend(game, power, stocks) : game, power, signs, ranked, !!character.rush);
  const count = kind ? squad(game, power, kind, signs, dash) : 0;
  const armed = kind ? spend(game, power, times(REGIMENTS[kind].cost, count), count) : game;
  const { build, goal } = ship(armed, power, count, character);
  const launched = build ? spend(armed, power, SHIPS[build].cost, 1) : armed;
  const explorer = scoutFor(game, power, character);
  const better = refit(launched, power, explorer);
  const left = better ? spend(launched, power, SHIPS[better.kind].cost) : launched;
  // Ъ45: земля за морем — раньше подарков; цена клетки, к которой идёт купец, отложена: остальные решения её не видят.
  const buyer = settles(game, character);
  const settler = buyer || landed(game, power);
  const land = settler ? purchase(left, power) : { orders: [], cost: {} };
  const funded = settler ? spend(left, power, land.cost) : left;
  // Наука и представительства — из казны; на сырьё остаётся то, что после них: в долг бот не берёт (Ъ17).
  // Кто зовёт племена в колонии, платит за это раньше науки: иначе до денег на подарки дело доходит к концу партии.
  // Ъ51: наука, подарки и выгода на рынке берут каждая свою долю денег сверх запаса, счёт — от казны в начале хода.
  const early = buyer ? embassies(funded, power, character, pit ? 0 : budget(game, power, 'diplomacy')) : null;
  // Ъ161: деньги, которые только копятся на отряд за море, науку не останавливают.
  const saving = !buyer && land.orders.length === 0;
  const science = study(early ? spend(funded, power, { money: embassyCost(game, power, early) }) : saving ? left : funded, power, character, undefined, pit ? 0 : schooling(game, power));
  const taught = saving ? spend(left, power, { ...land.cost, money: Math.min(shelf(left, power).money, (land.cost.money ?? 0) + science.cost) }) : spend(funded, power, { money: science.cost });
  const abroad = early ?? embassies(taught, power, character, pit ? 0 : budget(game, power, 'diplomacy'));
  // Ъ50: ученики — после науки и представительств, из того, что осталось; хозяйство не планирует им труда.
  const lessons = train(spend(taught, power, { money: embassyCost(game, power, abroad) }), power);
  const goals = [goal, regimentGoal(left, power, ranked()), fortGoal(left, power), trainGoal(game, power), settler && missing(game, power) ? { paper: UNIT_COST.paper! } : {}];
  const rest = spend(lessons.game, power, lessons.cost);
  const home = afloat(rest, power, shelf(whole, power).money, supplied(rest, power, character, economy(rest, power, count + Number(!!build), goals.reduce(atLeast), budget(game, power, 'market'))));
  // Ъ46, Ъ47: дела за морем — из того, что осталось после домашних; кому нашлось дело за морем, дома не работает.
  const seek = buyer || (settler && sails(game, character)) ? explore(game, power) : null;
  const afar = settler ? [...(seek ?? []), ...land.orders, ...develop(spend(funded, power, worksCost(game, home)), power)] : [];
  const household = apart([...home.filter((o) => !o.unit || !afar.some((a) => a.unit === o.unit)), ...afar]);
  // Чугуна на стройку и на улучшение полка сразу может не хватить: полк ждёт.
  const building = household.some((o) => ['improve', 'road', 'fort', 'port', 'rail', 'build', 'hire'].includes(o.order));
  return unique([
    ...(kind ? [{ power, order: 'enlist', kind, count }] : []),
    ...(build ? [{ power, order: 'build', kind: build, count: 1 }] : []),
    ...(better ? [{ power, order: 'refit', ships: [better.ship.id], kind: better.kind }] : []),
    ...household,
    ...lessons.orders,
    ...science.orders,
    ...pledges(game, power),
    ...unions(game, power),
    ...defences(game, power),
    ...warfare([explorer, better?.ship].reduce((g, s) => (s ? withoutShip(g, s) : g), whole), power, building ? null : build ? left : spend(left, power, stocks), character, signs, chest),
    ...(explorer ? scout(game, power, explorer) : []),
    ...abroad,
  ]);
};
