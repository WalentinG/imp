// Помощники тестов флота: шесть держав на карте с общим морем, корабли в нужных зонах, приказы `sail` и `mission`.
import { zoneCell } from '../src/board/index.ts';
import { validate, type Game, type Order } from '../src/index.ts';
import type { Courage, ShipKind } from '../src/content/index.ts';
import type { Holds, Ship } from '../src/modules/navy/api.ts';
import { capitalOf } from '../src/modules/politics/api.ts';
import { nav, patch, pol } from './helpers.ts';
import { said, step } from './lands.ts';

export const E = 'england';
export const F = 'france';
/** `[x, y]` первой клетки зоны — туда плывут. */
export const water = (game: Game, zone: number): [number, number] => {
  const cell = game.board.cells[zoneCell(game.board, zone)]!;
  return [cell.x, cell.y];
};
export const port = (game: Game, power: string): [number, number] => {
  const cell = game.board.cells[capitalOf(pol(game), power)]!;
  return [cell.x, cell.y];
};
export const sail = (game: Game, ships: string[], to: number | 'home', power = E): Order => ({ power, order: 'sail', ships, to: to === 'home' ? 'home' : water(game, to) });
export const mission = (ships: string[], kind: string, more: object = {}, power = E): Order => ({ power, order: 'mission', ships, kind, ...more });
export const why = (game: Game, order: Order): string => {
  const verdict = validate(game, order);
  return verdict.ok ? 'принят' : verdict.reason;
};
export const E1 = 'england-carrack-1';
export const E2 = 'england-carrack-2';
/** Корабли в море: `afloat(game, { [E1]: 2 })` — первая каракка в зоне 2 на стоянке; вместо числа можно дать часть корабля. */
export const afloat = (game: Game, where: Record<string, number | Partial<Ship>>): Game =>
  patch(game, 'navy', { ships: nav(game).ships.map((s) => (s.id in where ? { ...s, ...(typeof where[s.id] === 'number' ? { at: where[s.id], mission: { kind: 'anchor', courage: 'normal' } } : (where[s.id] as object)) } : s)) });
export const ships = (game: Game, power = E): Ship[] => nav(game).ships.filter((s) => s.owner === power);
export const holds = (game: Game, orders: Order[] = [], power = E): number => said(step(game, orders).events, 'navy/holds').find((h: Holds) => h.power === power).holds;


/** Отряд кораблей: `n` штук вида `kind` державы `owner`; без `at` — дома, с `at` — в зоне, с заданием `mission` (по умолчанию стоянка). */
export interface Squad {
  readonly owner: string;
  readonly kind: ShipKind;
  readonly n?: number;
  readonly at?: number;
  readonly mission?: string | { kind: string; port?: number; to?: number };
  readonly courage?: Courage;
  readonly damage?: number;
  readonly points?: number;
}

/** Все корабли партии заменены отрядами; имена — `держава-вид-номер` по порядку отрядов. */
export function squads(game: Game, ...list: Squad[]): Game {
  const count: Record<string, number> = {};
  const fleet = list.flatMap(({ owner, kind, n = 1, at, mission = 'anchor', courage = 'normal', damage = 0, points = 0 }) =>
    Array.from({ length: n }, (): Ship => {
      const id = `${owner}-${kind}-${(count[`${owner}-${kind}`] = (count[`${owner}-${kind}`] ?? 0) + 1)}`;
      const task = typeof mission === 'string' ? { kind: mission } : mission;
      return { id, owner, kind, damage, points, ...(at === undefined ? {} : { at, mission: { courage, ...task } as Ship['mission'] }) } as Ship;
    }),
  );
  return patch(game, 'navy', { ships: fleet });
}

/** Корабль по имени после хода. */
export const shipOf = (game: Game, id: string): Ship | undefined => nav(game).ships.find((s) => s.id === id);
