// Разведка моря: одна каракка обходит закрытые берега Нового Света, пока открыто не всё море.
import type { Game, Order, PowerId } from '@imp/rules';
import { seaZones, type ZoneId } from '@imp/rules/board';
import { placeOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { isMerchant, pol, shipsOf } from '../first/parts.ts';
import { dispatch } from '../first/voyage.ts';
import { hidden } from './common.ts';

/** Чей это корабль на разведке: первый купец. */
export const scoutOf = (game: Game, power: PowerId): Ship | undefined => shipsOf(game, power).find(isMerchant);

/** Закрытые морские зоны: за ними — земли, которых держава не видела. */
const closedZones = (game: Game, power: PowerId): ZoneId[] => {
  const closed = hidden(game, power);
  return seaZones(game.board).cells.flatMap((cells, i): ZoneId[] => (cells.some((c) => closed.has(c)) ? [i + 1] : []));
};

/** Разведка ещё идёт. */
export const scouting = (game: Game, power: PowerId): boolean => closedZones(game, power).length > 0;

export function scout(game: Game, power: PowerId, ship: Ship): Order[] {
  const far = (zone: ZoneId): number => stepsBetween(game.board, pol(game), power, placeOf(ship), zone) ?? Infinity;
  const goal = closedZones(game, power).sort((a, b) => far(a) - far(b) || a - b)[0];
  if (goal !== undefined) return dispatch(game, power, [ship], goal);
  return ship.at === undefined ? [] : dispatch(game, power, [ship], 'home');
}
