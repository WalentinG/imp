// Кого нанять и что построить: полк и корабль, не больше одного за ход, — и сколько чего на них держать.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, REGIMENTS, SHIPS, SHIP_KINDS, type Bundle, type Good, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { portZone } from '@imp/rules/board';
import { atWar } from '@imp/rules/modules/diplomacy';
import type { Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import type { Lots } from '@imp/rules/modules/trade';
import { shipOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { ashore, due, naval, rearm } from './armada.ts';
import { settles } from './estates.ts';
import { freighters } from './haul.ts';
import { affords, dip, eatersOf, ind, islander, isMerchant, pol, powersOf, regimentsOf, rich, shelf, shipsOf, tec, workersOf } from './parts.ts';
import { sails } from './overseas.ts';
import { RESERVE, seaward } from './science.ts';
import type { Sign } from './stance.ts';
import { fedBy, foodRoom, young } from './growth.ts';
import { wanted } from './roster.ts';
import { foodIncome } from './works.ts';

/** Крестьян, которых бот не отдаёт ни в полки, ни на корабли. */
export const HANDS = 4;
/** Столько рабочих хватает богатому, чтобы делать по полку за ход; остальные едоки полезнее в полках: еду за деньги не купить. */
const CREW = 12;

/** Еды на складе осталось на столько ходов — пора отдавать лишних рабочих в полки. */
const RATIONS = 5;

/** Земли стало меньше, и приход не кормит даже рабочих: рабочих не распустить, но крестьянин может уйти в полк. Полк без еды слабеет, а рабочий умер бы. */
function surplus(game: Game, power: PowerId): boolean {
  const own = shelf(game, power);
  return workersOf(game, power) > foodIncome(game, power) && FOODS.reduce((sum, food) => sum + own[food], 0) < RATIONS * eatersOf(game, power);
}

/** Ъ86: в раннем натиске полков на рабочего больше, чем у прочих малых держав (Ъ57). */
const RUSH = 3 / 4;

/** Самый нужный (Ъ81), на кого хватает склада и людей и кого прокормит земля. */
export function regiment(game: Game, power: PowerId, signs: readonly Sign[] = [], order: () => readonly RegimentKind[] = () => wanted(game, power), rush = false): RegimentKind | null {
  const peasants = ind(game).workers[power]!.peasant.total;
  // Ъ54: столицу возьмут — тогда рабочие уже ни к чему.
  if (signs.includes('capital') && peasants > 1) return order().find((kind) => affords(game, power, REGIMENTS[kind].cost)) ?? null;
  const hungry = peasants > 0 && surplus(game, power);
  // Ъ57, Ъ69: пока держава мала, на двух рабочих — один полк, и лишнего сверх того нет: крестьянин и ткань нужнее труду.
  if (!hungry && !islander(game, power) && regimentsOf(game, power).length >= workersOf(game, power) * (rush ? RUSH : 1 / 2) && young(game, power)) return null;
  if (!hungry && (peasants <= HANDS || foodRoom(game, power) < 0 || (regimentsOf(game, power).length >= workersOf(game, power) && !(rich(game, power) && workersOf(game, power) > CREW)))) return null;
  return order().find((kind) => affords(game, power, REGIMENTS[kind].cost)) ?? null;
}

/** Ъ54: сколько таких полков нанять разом. Обычно один; под угрозой столицы — на сколько хватит склада и крестьян, кроме последнего. */
export function squad(game: Game, power: PowerId, kind: RegimentKind, signs: readonly Sign[], dash = false): number {
  const own = shelf(game, power);
  const stock = Math.min(...Object.entries(REGIMENTS[kind].cost).map(([good, n]) => Math.floor(own[good as Good] / n)));
  const { total } = ind(game).workers[power]!.peasant;
  if (signs.includes('capital')) return Math.max(1, Math.min(stock, total - 1));
  return dash ? Math.max(1, Math.min(stock, total - HANDS, foodRoom(game, power))) : 1;
}

/** Сколько чего держать на следующий полк. Сталь — как только открыт вид, которому она нужна (Ъ16), если есть уголь; лошадь только покупают, поэтому рядом — полк без лошади. */
export function regimentGoal(game: Game, power: PowerId, order: readonly RegimentKind[] = wanted(game, power)): Lots {
  const own = shelf(game, power);
  const real = order.map((kind): Bundle => REGIMENTS[kind].cost).filter((cost) => !cost.steel || own.coal > 0 || own.steel >= cost.steel);
  const foot = real.find((cost) => !cost.horses) ?? {};
  const mounted = real[0]?.horses && own.money > RESERVE ? real[0] : {};
  // Ъ16: сталь — на первый вид, которому она нужна, даже если нужнее сейчас другой.
  const { steel } = real.find((cost) => cost.steel) ?? {};
  return atLeast(atLeast(foot, mounted), steel ? { steel } : {});
}

/** Цена `n` одинаковых. */
export const times = (cost: Bundle, n: number): Bundle => Object.fromEntries(Object.entries(cost).map(([good, k]) => [good, k! * n]));

/** Из двух запасов — больший по каждому товару. */
export const atLeast = (a: Bundle, b: Bundle): Lots => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((good) => [good, Math.max(a[good as Good] ?? 0, b[good as Good] ?? 0)]));

/** Самый вместительный из открытых купцов, который плывёт не медленнее каракки: ест он столько же. */
const roomiest = (game: Game, power: PowerId): ShipKind =>
  SHIP_KINDS.filter((kind) => SHIPS[kind].class === 'merchant' && SHIPS[kind].speed >= SHIPS.carrack.speed && shipOpen(tec(game), power, kind)).sort((a, b) => SHIPS[b].holds - SHIPS[a].holds)[0] ?? 'carrack';

/** Щ9: богатый переделывает купцов дома, по одному за ход, в самый вместительный вид: трюмов больше, а едоков столько же. */
export function refit(game: Game, power: PowerId, busy?: Ship): { ship: Ship; kind: ShipKind } | null {
  // Ъ143: боевой корабль — в лучший вид своего рода, раньше купцов.
  if (!rich(game, power)) return rearm(game, power, RESERVE);
  const kind = roomiest(game, power);
  const ship = shipsOf(game, power).find((s) => isMerchant(s) && s.at === undefined && s.id !== busy?.id && SHIP_KINDS.indexOf(s.kind) < SHIP_KINDS.indexOf(kind) && SHIPS[s.kind].holds < SHIPS[kind].holds);
  return ship && affords(game, power, SHIPS[kind].cost) ? { ship, kind } : rearm(game, power, RESERVE);
}

/** Ъ80: идёт война с державой, у чьей столицы есть море. */
const hunting = (game: Game, power: PowerId): boolean => powersOf(game).some((p) => p !== power && atWar(dip(game), power, p) && portZone(game.board, capitalOf(pol(game), p)) !== null);

/** Какой корабль нужен: боевой — пока их меньше положенного (Ъ140), потом купцы под товар и десант; их строит тот, кому до соперника только морем. */
function wantedShip(game: Game, power: PowerId, character: Character): ShipKind | null {
  // Ъ80: на войне с приморской державой боевых — не меньше, чем в характере; сухопутной и на войне — по росту (Ъ190).
  const kind = due(game, power, character, hunting(game, power) && !young(game, power) && !ashore(character) ? character.raiders : 0);
  if (kind) return kind;
  if (!seaward(game, power) && !sails(game, character)) return null;
  // Ъ140: боевой с трюмами каракки дома возит груз как купец (Щ12) — он вместо купца под груз, а не сверх него.
  const own = shipsOf(game, power);
  const merchants = own.filter((s) => isMerchant(s) || (!settles(game, character) && SHIPS[s.kind].holds >= SHIPS.carrack.holds)).length;
  return merchants < character.merchants + freighters(game, power) ? (rich(game, power) ? roomiest(game, power) : 'carrack') : null;
}

/** Строить ли корабль сейчас; нет — сколько чего на него держать. `recruits` — сколько едоков уже прибавил этот ход. */
export function ship(game: Game, power: PowerId, recruits: number, character: Character): { build: ShipKind | null; goal: Lots } {
  const kind = wantedShip(game, power, character);
  if (!kind) return { build: null, goal: {} };
  const { cost } = SHIPS[kind];
  const armed = SHIPS[kind].class !== 'merchant';
  // Ъ110: корабль — едок. Боевому, как полку, хватает места на одного; купца строит остров, воюющий с моря и держава с двенадцатью рабочими.
  const room = armed ? fedBy(game, power) - 1 >= recruits : foodRoom(game, power) > recruits && (islander(game, power) || hunting(game, power) || workersOf(game, power) >= CREW);
  const fed = ind(game).workers[power]!.peasant.total > HANDS - 1 && room;
  const build = fed && affords(game, power, cost);
  // Ъ142: материалы на боевой копит верфь; в срочном хозяйства они шли бы раньше чугуна на поля, и рост вставал. Любителю флота (Ъ189) они срочны.
  return { build: build ? kind : null, goal: build || (armed && !naval(character)) ? {} : (cost as Bundle) };
}
