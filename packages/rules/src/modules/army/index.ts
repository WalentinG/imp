// army — полки держав и малых стран (Ш1–Ш6).
//
// Фаза 0: просит у склада материалы на полки, у industry — крестьян. Производство: оплаченные
// полки встают в столицу. Наём — enlist.ts.

import type { GameEvent } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { GARRISON, REGIMENTS } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { draft } from '../industry/api.ts';
import { POLITICS, capitalOf, minorsOnMap, startingPolitics, type PoliticsState } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { ARMY, type ArmyState, type Enlisted } from './api.ts';
import { checkEnlist, musters, newRegiment } from './enlist.ts';

export const army = defineModule<ArmyState>({
  id: ARMY,

  init: ({ board, settings }) => {
    const politics = startingPolitics(board, settings);
    const state: ArmyState = { regiments: [] };
    for (const minor of minorsOnMap(settings)) {
      const { province } = board.cells[capitalOf(politics, minor)]!;
      for (const kind of GARRISON) state.regiments.push(newRegiment(state.regiments, minor, kind, province));
    }
    return state;
  },

  orders: { enlist: checkEnlist },

  phases: {
    orders: (ctx) => ({
      events: musters(ctx.orders, ctx)
        .filter((m) => !m.short)
        .flatMap((m) => [claim(m.claim, m.order.power, REGIMENTS[m.kind]), draft(m.claim, m.order.power)]),
    }),

    production: (ctx) => {
      const events: GameEvent[] = [];
      const regiments = [...ctx.self.regiments];
      const capital = (power: string): ProvinceId => ctx.board.cells[capitalOf(ctx.read<PoliticsState>(POLITICS), power)]!.province;
      for (const { order, kind, claim: id, short } of musters(ctx.orders, ctx)) {
        const { power } = order;
        if (short || !granted(ctx.events, id)) {
          events.push({ type: 'army/orderDropped', data: { order, reason: short ? 'не хватает крестьян' : 'не хватило материалов' } });
          continue;
        }
        const regiment = newRegiment(regiments, power, kind, capital(power));
        regiments.push(regiment);
        events.push({ type: 'army/enlisted', data: { power, regiment: regiment.id, kind } satisfies Enlisted });
      }
      return { state: { regiments }, events };
    },
  },
});
