// Переходы и задания хода (Щ18–Щ22): фаза `naval`, часть до встреч.

import type { DeepReadonly, GameEvent, Order } from '../../core/index.ts';
import { cellAt, zoneCell } from '../../board/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, noWarWith, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, ownerOf, type PoliticsState } from '../politics/api.ts';
import { placeOf, type Mission, type NavyState, type Sailed, type Ship } from './api.ts';
import { busy } from './busy.ts';
import { homeZone, zoneAt } from './route.ts';

/** Щ13: корабли дома, которым велено выйти в море в этот ход, — они уже не возят. */
export function leavers(orders: readonly Order[], ships: readonly DeepReadonly<Ship>[]): Set<string> {
  const home = new Set(ships.filter((s) => s.at === undefined).map((s) => s.id));
  return new Set(busy(orders).filter((b) => b.order.order === 'sail' && !b.clash).flatMap((b) => b.ships).filter((id) => home.has(id)));
}

/** Корабли после переходов и новых заданий. */
export interface Voyage {
  readonly ships: Ship[];
  readonly events: GameEvent[];
  /** Идут домой: до входа в порт они стоят в его зоне и там встречаются. */
  readonly entering: ReadonlySet<string>;
  /** Вышли из порта столицы в этот ход. */
  readonly left: ReadonlySet<string>;
}

const anchor = (courage: Mission['courage'] = 'normal'): Mission => ({ kind: 'anchor', courage });

/** Щ20, Щ54: задание против того, с кем войны больше нет, и высадка у своей области становятся стоянкой. */
export function lapse(ship: Ship, ctx: PhaseCtx<NavyState>): Ship {
  const { mission } = ship;
  if (!mission || (mission.kind !== 'blockade' && mission.kind !== 'landing')) return ship;
  const politics = ctx.read<PoliticsState>(POLITICS);
  const foe = mission.kind === 'blockade' ? ownerOf(ctx.board, politics, mission.port!) : null;
  const holds = mission.kind === 'landing' ? noWarWith(ctx, ship.owner, mission.to!, politics.owners[mission.to!] ?? null) === null : foe !== null && atWar(ctx.read<DiplomacyState>(DIPLOMACY), ship.owner, foe);
  return holds ? ship : { ...ship, mission: anchor(mission.courage) };
}

/** Применяет принятые приказы `sail` и `mission` в порядке подачи; из двух приказов на один корабль действует первый. */
export function voyage(ctx: PhaseCtx<NavyState>): Voyage {
  const politics = ctx.read<PoliticsState>(POLITICS);
  let ships = [...ctx.self.ships] as Ship[];
  const events: GameEvent[] = [];
  const entering = new Set<string>();
  const left = new Set<string>();
  const change = (ids: readonly string[], to: (s: Ship) => Ship): void => {
    ships = ships.map((s) => (ids.includes(s.id) ? to(s) : s));
  };
  for (const { order, ships: ids, clash } of busy(ctx.orders)) {
    if (order.order === 'refit') continue; // платит и меняет `production`
    if (clash) {
      events.push({ type: 'navy/orderDropped', data: { order, reason: 'корабль уже в другом приказе' } });
      continue;
    }
    const { power } = order;
    if (order.order === 'sail') {
      const from = placeOf(ships.find((s) => s.id === ids[0])!);
      const to = order.to === 'home' ? 'home' : zoneAt(ctx.board, order.to)!;
      const gate = homeZone(ctx.board, politics, power)!;
      change(ids, ({ spot: _spot, ...s }) => ({ ...s, at: to === 'home' ? gate : to, mission: anchor((order.courage as Mission['courage'] | undefined) ?? 'normal') }));
      // Щ51: флот зоны собирается на клетке последнего приказа.
      if (to !== 'home') {
        const [x, y] = order.to as [number, number];
        const cell = cellAt(ctx.board, x, y)!.id;
        const berth = cell === zoneCell(ctx.board, to) ? {} : { spot: cell };
        change(ships.filter((s) => s.owner === power && s.at === to && !entering.has(s.id)).map((s) => s.id), ({ spot: _spot, ...s }) => ({ ...s, ...berth }));
      }
      for (const id of ids) (to === 'home' ? entering : from === 'home' ? left : new Set()).add(id);
      events.push({ type: 'navy/sailed', data: { power, ships: ids, from, to } satisfies Sailed });
    } else {
      const { kind, courage = 'normal', port, to } = order as unknown as Mission & { port?: [number, number]; to?: number };
      const at = port && ctx.board.cells[port[1] * ctx.board.w + port[0]]!.id;
      change(ids, (s) => ({ ...s, mission: { kind, courage, ...(kind === 'blockade' ? { port: at } : {}), ...(kind === 'landing' ? { to } : {}) } }));
    }
  }
  return { ships: ships.map((s) => lapse(s, ctx)), events, entering, left };
}

/** Корабли, дошедшие до дома, больше не в море. */
export const arrive = (ships: readonly Ship[], entering: ReadonlySet<string>): Ship[] =>
  ships.map((s) => {
    if (!entering.has(s.id)) return s;
    const { at: _at, mission: _mission, spot: _spot, ...home } = s;
    return home;
  });
