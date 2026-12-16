// Как флот бота плывёт: ведёт корабли к цели и там даёт задание. Решения — admiral.ts.
import { seaZones, zoneCell, type ZoneId } from '../src/board/index.ts';
import type { Courage, MissionKind } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import { placeOf, type Place, type Ship } from '../src/modules/navy/api.ts';
import { speedOf } from '../src/modules/navy/battle.ts';
import { stepsBetween } from '../src/modules/navy/route.ts';
import { pol } from './helpers.ts';

/** Что делать на месте: `to` — область высадки, `port` — клетка порта блокады. */
export interface Duty {
  readonly kind: MissionKind;
  readonly courage?: Courage;
  readonly to?: number;
  readonly port?: number;
}

const spot = (game: Game, cell: number): [number, number] => [game.board.cells[cell]!.x, game.board.cells[cell]!.y];

/** Следующая остановка на пути к цели: сама цель или зона, до которой хватает хода и от которой до цели ближе всего; null — ближе не подойти. */
function stop(game: Game, power: PowerId, ships: readonly Ship[], goal: Place): Place | null {
  const steps = (from: Place, to: Place): number => stepsBetween(game.board, pol(game), power, from, to) ?? Infinity;
  const [from, speed] = [placeOf(ships[0]!), speedOf(ships)];
  if (steps(from, goal) <= speed) return goal;
  const near = seaZones(game.board).cells.map((_, i) => i + 1).filter((z) => z !== from && steps(from, z) <= speed);
  const best = near.sort((a, b) => steps(a, goal) - steps(b, goal) || a - b)[0];
  return best !== undefined && steps(best, goal) < steps(from, goal) ? best : null;
}

const same = ({ mission }: Ship, { kind, courage = 'normal', to, port }: Duty): boolean => mission?.kind === kind && mission.courage === courage && mission.to === to && mission.port === port;

/** Приказы кораблям с одной целью: кто на месте — задание, остальные — в путь; корабли из разных мест плывут отдельно. */
export function dispatch(game: Game, power: PowerId, ships: readonly Ship[], goal: Place, duty: Duty = { kind: 'anchor' }): Order[] {
  return [...new Set(ships.map(placeOf))].flatMap((place): Order[] => {
    const group = ships.filter((s) => placeOf(s) === place);
    if (place === goal) {
      const idle = goal === 'home' ? [] : group.filter((s) => !same(s, duty));
      const { port, ...rest } = duty;
      return idle.length ? [{ power, order: 'mission', ships: idle.map((s) => s.id), ...rest, ...(port === undefined ? {} : { port: spot(game, port) }) }] : [];
    }
    const next = stop(game, power, group, goal);
    return next === null ? [] : [{ power, order: 'sail', ships: group.map((s) => s.id), to: next === 'home' ? 'home' : spot(game, zoneCell(game.board, next as ZoneId)) }];
  });
}
