// Груз по воде: что земля без дороги к столице отдаёт своим портам, сколько из этого еды и чем занять трюмы.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, SHIPS, type Good } from '@imp/rules/content';
import { yieldOf } from '@imp/rules/modules/civilians';
import { holdsOf } from '@imp/rules/modules/navy';
import { links, type TransportState } from '@imp/rules/modules/transport';
import { civ, isMerchant, nav, pol, shelf, shipsOf, tec } from './parts.ts';
import { goodAt } from './prospect.ts';

type Cargo = Partial<Record<Good, number>>;

/** Что ждёт трюмов в своих портах за ход. */
function waiting(game: Game, power: PowerId): Cargo {
  const sum: Cargo = {};
  for (const [cell, { land, water }] of links(game.board, pol(game), civ(game), tec(game), power)) {
    const made = yieldOf(game.board, civ(game), cell);
    // О руде, которую не разведали, бот не знает (Ъ4).
    const n = made && goodAt(game, power, cell) === made.good ? Math.min(made.amount - land, water) : 0;
    if (n > 0) sum[made!.good] = (sum[made!.good] ?? 0) + n;
  }
  return sum;
}
const total = (cargo: Cargo, goods = Object.keys(cargo) as readonly Good[]): number => goods.reduce((sum, good) => sum + (cargo[good] ?? 0), 0);

/** Еда по воде, на которую можно рассчитывать: половина трюмов всех купцов, остальные бывают в десанте. */
export function foodAfloat(game: Game, power: PowerId): number {
  const room = shipsOf(game, power).filter(isMerchant).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  return Math.min(Math.floor(room / 2), total(waiting(game, power), FOODS));
}

/** Больше стольких купцов сверх характера бот под груз не строит. */
const FREIGHTERS = 4;
export const freighters = (game: Game, power: PowerId): number => Math.min(FREIGHTERS, Math.ceil(total(waiting(game, power)) / SHIPS.carrack.holds));

/** Сверх еды — сырьё, которого на складе меньше этого; остальные трюмы торгуют. */
const ENOUGH = 12;
const NEXT: readonly Good[] = [...FOODS, 'iron', 'copper', 'tin', 'coal', 'wool', 'timber'];

/** П9: делит трюмы: сперва еда, потом сырьё. Кто возит богатства с купленной земли, оставляет деление движку: оно знает и о них. */
export function haul(game: Game, power: PowerId): Order[] {
  const cargo = waiting(game, power);
  if (!total(cargo) || Object.values(civ(game).lots).includes(power)) return [];
  let free = holdsOf(nav(game), power);
  const split: Cargo = {};
  for (const good of NEXT) {
    const n = (FOODS as readonly Good[]).includes(good) || shelf(game, power)[good] < ENOUGH ? Math.min(free, cargo[good] ?? 0) : 0;
    if (n > 0) split[good] = n;
    free -= n;
  }
  const old = (game.state.modules.transport as TransportState).split[power];
  return JSON.stringify(old) === JSON.stringify(split) ? [] : [{ power, order: 'holds', split }];
}
