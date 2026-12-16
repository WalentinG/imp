// Общее для ботов Нового Света: проверка приказа правилами, деньги, места на карте. Состояние читает `../first/parts.ts`: первая версия бота не меняется (Ъ38).
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { hiddenFrom } from '@imp/rules/modules/civilians';
import { capitalOf, newWorld, tribesOnMap } from '@imp/rules/modules/politics';
import { civ, minorsOf, pol, shelf } from '../first/parts.ts';

/** Примут ли приказ правила. */
export const accepted = (game: Game, order: Order): boolean => validate(game, order).ok;

/** Приказы хода, которые правила примут. */
export const valid = (game: Game, orders: readonly Order[]): Order[] => orders.filter((o) => accepted(game, o));

/** Казна, ниже которой бот не дарит, не нанимает и не покупает землю. */
export const RESERVE = 1000;
export const money = (game: Game, power: PowerId): number => shelf(game, power).money;

export const spot = (game: Game, cell: CellId): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });

/** Что держава ещё не открыла; одно на состояние и державу. */
const closed = new WeakMap<object, Map<PowerId, ReadonlySet<CellId>>>();
export function hidden(game: Game, power: PowerId): ReadonlySet<CellId> {
  const state = civ(game);
  const known = closed.get(state) ?? new Map<PowerId, ReadonlySet<CellId>>();
  closed.set(state, known);
  if (!known.has(power)) known.set(power, hiddenFrom(game.board, game.state.settings, state, power));
  return known.get(power)!;
}

/** Независимые племена и малые страны Старого Света; колонии — ни там, ни там. */
const free = (game: Game): string[] => minorsOf(game).filter((m) => !(m in pol(game).colonies));
export const tribesOf = (game: Game): string[] => free(game).filter((m) => tribesOnMap(game.state.settings).includes(m));
export const countriesOf = (game: Game): string[] => free(game).filter((m) => !tribesOnMap(game.state.settings).includes(m));
/** Племена, чью столицу держава открыла: только с ними можно иметь дело (Й14). */
export const knownTribes = (game: Game, power: PowerId): string[] => tribesOf(game).filter((t) => !hidden(game, power).has(capitalOf(pol(game), t)));

/** Клетки суши Нового Света. */
export const overseasLand = (game: Game): CellId[] => [...newWorld(game.state.settings)].flatMap((p) => [...game.board.provinces.get(p)!.cells]);
