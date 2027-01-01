// Груз по воде: что земля без дороги к столице отдаёт своим портам, сколько из этого еды и чем занять трюмы.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, RICHES, SHIPS, isRich, type Bundle, type Good, type Rich } from '@imp/rules/content';
import { lotOf, yieldOf } from '@imp/rules/modules/civilians';
import { holdsOf } from '@imp/rules/modules/navy';
import { validate } from '@imp/rules';
import { portsOf, waysIn, type TransportState } from '@imp/rules/modules/transport';
import { civ, ind, isMerchant, labor, linksOf, minorsOf, nav, pol, rich, shelf, shipsOf, tec } from './parts.ts';
import { stranded } from './iron.ts';
import { trainedOf } from './train.ts';
import { goodAt } from './prospect.ts';

type Cargo = Partial<Record<Good, number>>;

/** Что ждёт трюмов за ход: своё в своих портах и богатства с купленных клеток в чужих (Й32). */
export function waiting(game: Game, power: PowerId): Cargo {
  const sum: Cargo = {};
  for (const [cell, { land, water }] of linksOf(game, power)) {
    const made = yieldOf(game.board, civ(game), cell);
    // О руде, которую не разведали, бот не знает (Ъ4).
    const n = made && goodAt(game, power, cell) === made.good ? Math.min(made.amount - land, water) : 0;
    if (n > 0) sum[made!.good] = (sum[made!.good] ?? 0) + n;
  }
  // К7: рыба каждого порта, кроме столицы, тоже ждёт трюмов.
  const { cells } = game.board;
  for (const port of portsOf(game.board, pol(game), civ(game), power).slice(1)) {
    const fish = [port, ...cells[port]!.neighbors].filter((n) => cells[n]!.terrain!.water || cells[n]!.river).length;
    if (fish) sum.fish = (sum.fish ?? 0) + fish;
  }
  if (Object.values(civ(game).lots).includes(power))
    for (const country of minorsOf(game))
      for (const [cell, { water }] of waysIn(game.board, pol(game), civ(game), tec(game), country)) {
        const made = lotOf(civ(game), cell) === power ? yieldOf(game.board, civ(game), cell) : null;
        const n = made && isRich(made.good) ? Math.min(made.amount, water) : 0;
        if (n > 0) sum[made!.good] = (sum[made!.good] ?? 0) + n;
      }
  return sum;
}
const total = (cargo: Cargo, goods = Object.keys(cargo) as readonly Good[]): number => goods.reduce((sum, good) => sum + (cargo[good] ?? 0), 0);

/** Ъ119: с таким запасом еды бот считает всю еду, которую трюмы дома везут сейчас: уйдут купцы в десант — запас это покроет. */
const BUFFER = 40;

/** Еда по воде, на которую можно рассчитывать: половина трюмов всех купцов, остальные бывают в десанте; с запасом еды — всё, что трюмы везут. */
export function foodAfloat(game: Game, power: PowerId): number {
  const room = shipsOf(game, power).filter(isMerchant).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  const sure = Math.min(Math.floor(room / 2), total(waiting(game, power), FOODS));
  return FOODS.reduce((sum, food) => sum + shelf(game, power)[food], 0) >= BUFFER ? Math.max(sure, total(splitOf(game, power), FOODS)) : sure;
}

/** Больше стольких купцов сверх характера бот под груз не строит. */
const FREIGHTERS = 4;
export const freighters = (game: Game, power: PowerId): number => Math.min(FREIGHTERS, Math.ceil(total(waiting(game, power)) / SHIPS.carrack.holds));

/** Сверх еды — сырьё, которого на складе меньше этого; остальные трюмы торгуют. */
const ENOUGH = 12;
export const RAW: readonly Good[] = ['iron', 'copper', 'tin', 'coal', 'wool', 'timber', 'sugarCane', 'tobacco', 'furs'];
/** Столько трюмов богатый оставляет торгам: на полк с его крестьянином уходит около дюжины сырья, а богатства подождут. */
const BUYING = 12;
const RICH = (Object.keys(RICHES) as Rich[]).sort((a, b) => RICHES[b] - RICHES[a]);

/**
 * П9: делит трюмы: сперва еда, но не больше половины — на столько рассчитывает `foodAfloat`, — потом богатства от дорогих к дешёвым, остальная еда и сырьё.
 * Ъ50: после первой еды — по два трюма на обученного торгам: под сырьё роскоши, без неё обученный не работает вовсе. Ъ189: и `keep` — под медь и олово на боевой корабль.
 */
export function splitOf(game: Game, power: PowerId, keep = 0): Cargo {
  const cargo = waiting(game, power);
  if (!total(cargo)) return {};
  let free = holdsOf(nav(game), power);
  const split: Cargo = {};
  const load = (goods: readonly Good[], most: number): void => {
    let room = Math.min(free, most);
    for (const good of goods) {
      const n = Math.min(room, (cargo[good] ?? 0) - (split[good] ?? 0));
      if (n <= 0) continue;
      split[good] = (split[good] ?? 0) + n;
      room -= n;
      free -= n;
    }
  };
  load(FOODS, Math.floor(free / 2));
  // Ъ181: в железной яме трюмы нужны железу раньше богатств и сырья.
  free -= Math.min(free, 2 * trainedOf(ind(game).workers[power]!) + 2 * Number(stranded(game, power)) + keep);
  load(RICH, rich(game, power) ? Math.max(0, free - BUYING) : free);
  load(FOODS, free);
  load(RAW.filter((good) => shelf(game, power)[good] < ENOUGH), free);
  return split;
}

/** Сколько трюмов остаётся торгам после груза по воде. */
export const tradeRoom = (game: Game, power: PowerId, keep = 0): number => holdsOf(nav(game), power) - total(splitOf(game, power, keep));

export function haul(game: Game, power: PowerId, keep = 0): Order[] {
  const split = splitOf(game, power, keep);
  if (!total(split) && !total(waiting(game, power))) return [];
  const old = (game.state.modules.transport as TransportState).split[power];
  return JSON.stringify(old) === JSON.stringify(split) ? [] : [{ power, order: 'holds', split }];
}

/** Ъ114: столько купцов — и ради торговли новых не строят: каждый — едок. */
const FLEET = 6;
/** Крестьян, которых на корабль не отдают. */
const CREW = 4;
/** Ъ114: с такой казной стоит строить корабль ради сырья. */
const PURSE = 1000;
/** Малой державе корабль ради сырья рано: едок нужнее в поле. */
const GROWN = 8;
/** Сырьё, из которого делают материалы строек и ткань. */
const INPUTS = ['iron', 'timber', 'wool'] as const;

/**
 * Ъ114: корабль под торговлю. Деньги дают только торги, а торгам нужны трюмы дома. Бот строит каракку раньше, чем нанимает рабочего,
 * когда трюмов торгам меньше, чем у одной каракки, — купцы в десанте или целиком под грузом, — или когда сырья на складе меньше, чем труда,
 * трюмов тоже, а деньги на сырьё есть. `spare` — скольких едоков ещё прокормит. Не хватает материалов — `goal`: их бот копит раньше строек.
 */
export function trader(game: Game, power: PowerId, spare: number): { build: boolean; goal: Bundle } {
  const order: Order = { power, order: 'build', kind: 'carrack', count: 1 };
  const [room, own, work] = [tradeRoom(game, power), shelf(game, power), labor(game, power)];
  const dry = work >= GROWN && room < work && INPUTS.reduce((sum, good) => sum + own[good], 0) < work && own.money >= PURSE;
  const wanted = spare > 0 && (room < SHIPS.carrack.holds || dry) && shipsOf(game, power).filter(isMerchant).length < FLEET && ind(game).workers[power]!.peasant.total > CREW;
  if (!wanted) return { build: false, goal: {} };
  return validate(game, order).ok ? { build: true, goal: {} } : { build: false, goal: SHIPS.carrack.cost };
}
