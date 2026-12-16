// navy — корабли держав (Щ1, Щ2) и их трюмы (Щ12). У малых стран кораблей нет.
//
// Фаза 0: объявляет трюмы державы на ход, `transport` и `trade` берут их из события `navy/holds`.
// Модуль стоит первым в `MODULES`: корабли оплачиваются и едят раньше полков.
//
// Настройки: modules.navy = { start: ['carrack', 'carrack'] } — корабли каждой державы на старте.

import type { GameEvent } from '../../core/index.ts';
import { SHIPS, START_SHIPS, isShip, type ShipKind } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { draft } from '../industry/api.ts';
import { POLITICS, fallenIn, ifPlaying, playing, type PoliticsState } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { NAVY, holdsOf, type Built, type Holds, type NavyState, type Ship } from './api.ts';
import { checkBuild, layings } from './build.ts';
import { newShip } from './ships.ts';

export interface NavySettings {
  readonly start?: readonly ShipKind[];
}

export const navy = defineModule<NavyState>({
  id: NAVY,

  init: ({ settings }) => {
    const start = (settings.modules[NAVY] as NavySettings | undefined)?.start ?? START_SHIPS;
    for (const kind of start) if (!isShip(kind)) throw new Error(`navy: нет корабля ${String(kind)}`);
    const ships: Ship[] = [];
    for (const power of settings.powers) for (const kind of start) ships.push(newShip(ships, power, kind));
    return { ships };
  },

  orders: ifPlaying({ build: checkBuild }),

  phases: {
    orders: (ctx) => ({
      events: [
        ...playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS)).map((power): GameEvent => ({ type: 'navy/holds', data: { power, holds: holdsOf(ctx.self, power) } satisfies Holds })),
        ...layings(ctx.orders, ctx)
          .filter((l) => !l.short)
          .flatMap((l) => [claim(l.claim, l.order.power, SHIPS[l.kind].cost), draft(l.claim, l.order.power)]),
      ],
    }),

    production: (ctx) => {
      const fallen = fallenIn(ctx.events);
      const ships = [...ctx.self.ships] as Ship[];
      const events: GameEvent[] = [];
      for (const { order, kind, claim: id, short } of layings(ctx.orders, ctx)) {
        const { power } = order;
        const reason = fallen.includes(power) ? 'держава пала' : short ? 'не хватает крестьян' : granted(ctx.events, id) ? null : 'не хватило материалов';
        if (reason) {
          events.push({ type: 'navy/orderDropped', data: { order, reason } });
          continue;
        }
        const ship = newShip(ships, power, kind);
        ships.push(ship);
        events.push({ type: 'navy/built', data: { power, ship: ship.id, kind } satisfies Built });
      }
      return { state: { ships }, events };
    },
  },
});
