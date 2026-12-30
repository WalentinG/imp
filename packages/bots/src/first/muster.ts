// Кого нанять и что построить: полк и корабль, не больше одного за ход, — и чего на них не хватает.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, REGIMENTS, SHIPS, type Bundle, type Good, type RegimentKind, type ShipKind } from '@imp/rules/content';
import type { Lots } from '@imp/rules/modules/trade';
import { regimentOpen, shipOpen } from '@imp/rules/modules/technology';
import { affords, eatersOf, ind, isMerchant, regimentsOf, shelf, shipsOf, tec, workersOf } from './parts.ts';
import { RESERVE, seaward } from './science.ts';
import { foodIncome } from './works.ts';

/** Крестьян, которых бот не отдаёт ни в полки, ни на корабли. */
const HANDS = 4;
/** Сколько держать купцов — они и возят товар, и высаживают десант — и боевых кораблей. */
const MERCHANTS = 3;
const RAIDERS = 2;

export const lineKind = (game: Game, power: PowerId): RegimentKind => (regimentOpen(tec(game), power, 'halberdiers') ? 'halberdiers' : 'pikemen');

/** Еды на складе осталось на столько ходов — пора отдавать лишних рабочих в полки. */
const RATIONS = 5;

/** Земли стало меньше, и приход не кормит даже рабочих: рабочих не распустить, но крестьянин может уйти в полк. Полк без еды слабеет, а рабочий умер бы. */
function surplus(game: Game, power: PowerId): boolean {
  const own = shelf(game, power);
  return workersOf(game, power) > foodIncome(game, power) && FOODS.reduce((sum, food) => sum + own[food], 0) < RATIONS * eatersOf(game, power);
}

/** Пушка версии 1: конная артиллерия, пока её нет — кулеврина. Без пушек стену не взять (Ч9). */
const gunKind = (game: Game, power: PowerId): RegimentKind => (regimentOpen(tec(game), power, 'horseArtillery') ? 'horseArtillery' : 'culverin');

/** На двух стрелков — пушку, если её есть из чего сделать, или лучника — один пикинёр или алебардист; на что хватает склада и людей и что прокормит земля. */
export function regiment(game: Game, power: PowerId): RegimentKind | null {
  const own = regimentsOf(game, power);
  const peasants = ind(game).workers[power]!.peasant.total;
  if (peasants > 0 && surplus(game, power)) return ([lineKind(game, power), 'bowmen'] as const).find((kind) => affords(game, power, REGIMENTS[kind].cost)) ?? null;
  if (peasants <= HANDS || eatersOf(game, power) > foodIncome(game, power) || own.length >= workersOf(game, power)) return null;
  const foot = own.filter((r) => REGIMENTS[r.kind].arm === 'lineInfantry').length;
  const gun = affords(game, power, REGIMENTS[gunKind(game, power)].cost);
  const kind = own.length - foot > 2 * foot ? lineKind(game, power) : gun ? gunKind(game, power) : 'bowmen';
  return affords(game, power, REGIMENTS[kind].cost) ? kind : null;
}

/** Какой корабль нужен: сперва под десант, потом боевой. Флот держит тот, кому до соперника только морем. */
function wantedShip(game: Game, power: PowerId): ShipKind | null {
  if (!seaward(game, power)) return null;
  const own = shipsOf(game, power);
  const merchants = own.filter(isMerchant).length;
  if (merchants < MERCHANTS) return 'carrack';
  return own.length - merchants < RAIDERS && shipOpen(tec(game), power, 'sloop') ? 'sloop' : null;
}

const missing = (game: Game, power: PowerId, cost: Bundle): Lots =>
  Object.fromEntries(Object.entries(cost).map(([good, n]) => [good, n! - shelf(game, power)[good as Good]] as const).filter(([, n]) => n > 0));

/** `recruits` — сколько едоков уже прибавил этот ход. */
export function ship(game: Game, power: PowerId, recruits: number): { build: ShipKind | null; needs: Lots } {
  const kind = wantedShip(game, power);
  if (!kind) return { build: null, needs: {} };
  if (affords(game, power, SHIPS[kind].cost)) {
    const fed = ind(game).workers[power]!.peasant.total > HANDS - 1 && eatersOf(game, power) + recruits < foodIncome(game, power);
    return { build: fed ? kind : null, needs: {} };
  }
  return { build: null, needs: shelf(game, power).money > RESERVE ? missing(game, power, SHIPS[kind].cost) : {} };
}

/** Заявки на пушку: кулеврине — бронза; конной артиллерии — сперва лошадь, с ней бронза. */
export function gunNeeds(game: Game, power: PowerId): Lots {
  if (shelf(game, power).money < RESERVE) return {};
  const { horses, ...rest } = missing(game, power, REGIMENTS[gunKind(game, power)].cost);
  return horses ? { horses } : rest;
}
