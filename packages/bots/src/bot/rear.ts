// Цена завоевания (Ъ78–Ъ80): встречный удар, удар в спину завоевателю и блокада, которой его душат.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ProvinceId } from '@imp/rules/board';
import type { Regiment } from '@imp/rules/modules/army';
import { atWar } from '@imp/rules/modules/diplomacy';
import { might, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf, newWorld, provincesHeld } from '@imp/rules/modules/politics';
import { armyOf } from './force.ts';
import { dip, homeOf, isMerchant, minorsOf, pol, powersOf, shipsOf } from './parts.ts';
import { homelands } from './stance.ts';
import { strikes } from './strikes.ts';
import { dispatch } from './voyage.ts';

/** Ъ79: воюет и уже держит в Старом Свете больше, чем на старте. */
export const conqueror = (game: Game, power: PowerId): boolean =>
  powersOf(game).includes(power) &&
  provincesHeld(game.state.settings, pol(game), power) > homelands(game, power).filter((p) => !newWorld(game.state.settings).has(p)).length &&
  [...powersOf(game), ...minorsOf(game)].some((p) => p !== power && atWar(dip(game), power, p));

/** Ъ79: полки держав, которые уже бьют завоевателя: против них он держит столько же своих. */
export const tied = (game: Game, power: PowerId, foe: string): number =>
  conqueror(game, foe) ? powersOf(game).filter((p) => p !== power && p !== foe && atWar(dip(game), p, foe)).reduce((sum, p) => sum + armyOf(game, p).length, 0) : 0;

/** Ъ78: встречный удар: столицы держав-врагов и свои потерянные области — раньше, чем полки разойдутся по гарнизонам. */
export function counter(game: Game, power: PowerId, rivals: readonly PowerId[], army: readonly Regiment[], chest: number): Order[] {
  const own = homelands(game, power);
  const capitals = rivals.map((r) => homeOf(game, r));
  const prize = (to: ProvinceId): boolean => capitals.includes(to) || (own.includes(to) && rivals.includes(pol(game).owners[to] ?? ''));
  return strikes(game, power, rivals, army, (to) => !prize(to), chest).filter((o) => o.order === 'attack');
}

/** Боевые корабли державы. */
const warships = (game: Game, power: PowerId): Ship[] => shipsOf(game, power).filter((s) => !isMerchant(s));

/** Ъ80: можно ли запереть столицу врага: она у моря, туда есть путь, и боевых кораблей там не сильнее. */
export function squeezes(game: Game, power: PowerId, foe: PowerId, fleet: readonly Ship[] = warships(game, power)): boolean {
  const zone = portZone(game.board, capitalOf(pol(game), foe));
  return fleet.length > 0 && zone !== null && stepsBetween(game.board, pol(game), power, 'home', zone) !== null && might(fleet) >= might(warships(game, foe));
}

/** Ъ80: боевые корабли без другого дела встают у столицы врага, у которого флот слабее; завоеватель — первым. */
export function blockade(game: Game, power: PowerId, rivals: readonly PowerId[], fleet: readonly Ship[]): Order[] | null {
  const foe = rivals.filter((r) => squeezes(game, power, r, fleet)).sort((a, b) => Number(conqueror(game, b)) - Number(conqueror(game, a)) || might(warships(game, a)) - might(warships(game, b)))[0];
  if (foe === undefined) return null;
  const port = capitalOf(pol(game), foe);
  return dispatch(game, power, fleet, portZone(game.board, port)!, { kind: 'blockade', port });
}
