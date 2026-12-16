// navy — корабли держав (Щ1, Щ2) и их трюмы (Щ12). У малых стран кораблей нет.
//
// Фаза 0: объявляет трюмы державы на ход, `transport` и `trade` берут их из события `navy/holds`.
// Модуль стоит первым в `MODULES`: корабли оплачиваются и едят раньше полков.
//
// Настройки: modules.navy = { start: ['carrack', 'carrack'] } — корабли каждой державы на старте.

import type { GameEvent } from '../../core/index.ts';
import { START_SHIPS, isShip, type ShipKind } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { POLITICS, playing, type PoliticsState } from '../politics/api.ts';
import { NAVY, holdsOf, type Holds, type NavyState, type Ship } from './api.ts';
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

  phases: {
    orders: ({ self, board, settings, read }) => ({
      events: playing(board, settings, read<PoliticsState>(POLITICS)).map((power): GameEvent => ({ type: 'navy/holds', data: { power, holds: holdsOf(self, power) } satisfies Holds })),
    }),
  },
});
