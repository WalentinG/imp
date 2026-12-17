// Очередь «Следующий ›» для полков и кораблей: где они стоят и кто из них ждёт приказа. DOM здесь нет.
import { viewFor, type Game, type PowerId } from '@imp/rules';
import { cellAt } from '@imp/rules/board';
import { isBroken } from '@imp/rules/modules/army';
import { seenOf, type Draft } from './draft.ts';
import { forceOrderOf, forcesAt, type Key, type Point } from './forceOrders.ts';

/** Остановка очереди: полки одной области или корабли одного места; клетка — та, где их рисует карта. */
export interface Stop {
  readonly id: string;
  readonly key: Key;
  readonly at: Point;
  readonly names: readonly string[];
}

/** Все остановки хода. Разбитому полку приказа не дать, а корабль в дозоре или на высадке уже при деле: их здесь нет. */
export function forceStops(game: Game, me: PowerId): Stop[] {
  const seen = seenOf({ game, me });
  const { armies, fleets } = viewFor(game, me);
  const stop = (key: Key) => ({ x, y }: Point): Stop => {
    const { regiments, ships } = forcesAt(seen, me, cellAt(seen.board, x, y)!);
    const able = key === 'regiments' ? regiments.filter((r) => !isBroken(r)) : ships.filter((s) => !s.mission || s.mission.kind === 'anchor');
    return { id: `${key}:${x},${y}`, key, at: { x, y }, names: able.map(({ id }) => id) };
  };
  const mine = ({ owner }: { owner: PowerId }): boolean => owner === me;
  return [...armies.filter(mine).map(stop('regiments')), ...fleets.filter(mine).map(stop('ships'))].filter(({ names }) => names.length > 0);
}

/** Кто на остановке ждёт: без приказа в черновике и не оставлен стоять. */
export const waitingAt = ({ key, names }: Stop, draft: Draft, resting: ReadonlySet<string>): string[] => names.filter((name) => !resting.has(name) && !forceOrderOf(draft, key, name));
