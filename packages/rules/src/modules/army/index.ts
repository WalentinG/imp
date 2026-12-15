// army — полки держав и малых стран (Ш1–Ш10, Э12).
//
// Фаза 0: просит у склада материалы на полки, у industry — крестьян. Производство: оплаченные
// полки встают в столицу. Победа: гарнизоны присоединённых стран переходят державам. Суша: переходы.
// Фаза гражданских: полки держав едят то, что осталось после рабочих. 
// Наём — enlist.ts, переходы — march.ts, еда — feed.ts.

import type { GameEvent } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { GARRISON, REGIMENTS } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import type { Joined } from '../diplomacy/api.ts';
import { draft } from '../industry/api.ts';
import { POLITICS, capitalOf, minorsOnMap, startingPolitics, type PoliticsState } from '../politics/api.ts';
import { STOCK, claim, granted, type StockState } from '../stock/api.ts';
import { ARMY, type ArmyState, type Died, type Enlisted, type Fed, type GarrisonJoined, type Marched, type Regiment } from './api.ts';
import { checkEnlist, musters, newRegiment } from './enlist.ts';
import { feed } from './feed.ts';
import { checkMarch, marches } from './march.ts';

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

  orders: { enlist: checkEnlist, march: checkMarch },

  phases: {
    orders: (ctx) => ({
      events: musters(ctx.orders, ctx)
        .filter((m) => !m.short)
        .flatMap((m) => [claim(m.claim, m.order.power, REGIMENTS[m.kind].cost), draft(m.claim, m.order.power)]),
    }),

    victory: ({ self, events }) => {
      const out: GameEvent[] = [];
      let regiments = self.regiments as Regiment[];
      for (const event of events) {
        if (event.type !== 'diplomacy/joined') continue;
        const { power, minor } = event.data as Joined;
        const moved = regiments.filter((r) => r.owner === minor).map((r) => r.id);
        out.push({ type: 'army/joined', data: { power, minor, regiments: moved } satisfies GarrisonJoined });
        regiments = regiments.map((r) => (r.owner === minor ? { ...r, owner: power } : r));
      }
      return { state: { regiments }, events: out };
    },

    land: ({ self, orders }) => {
      const events: GameEvent[] = [];
      let regiments = self.regiments as Regiment[];
      const { going, dropped } = marches(orders);
      for (const { order, names, to } of going) {
        const walking = regiments.filter((r) => names.includes(r.id));
        for (const from of new Set(walking.map((r) => r.province)))
          events.push({ type: 'army/marched', data: { power: order.power, regiments: walking.filter((r) => r.province === from).map((r) => r.id), from, to } satisfies Marched });
        regiments = regiments.map((r) => (names.includes(r.id) ? { ...r, province: to } : r));
      }
      for (const order of dropped) events.push({ type: 'army/orderDropped', data: { order, reason: 'полку уже отдан приказ' } });
      return { state: { regiments }, events };
    },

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

    civilians: ({ self, settings, events: before, read }) => {
      // Э12: в ход присоединения гарнизон не ест и не голодает.
      const joined = new Set(before.filter((e) => e.type === 'army/joined').flatMap((e) => (e.data as GarrisonJoined).regiments));
      const eats = (r: Regiment, power: string): boolean => r.owner === power && !joined.has(r.id);
      const events: GameEvent[] = [];
      let regiments = self.regiments as Regiment[];
      for (const power of settings.powers) {
        const own = regiments.filter((r) => eats(r, power));
        if (!own.length) continue;
        const meal = feed(own, read<StockState>(STOCK)[power]!);
        if (meal.hungry < own.length) events.push(claim(`${ARMY}:food:${power}`, power, meal.eaten));
        events.push({ type: 'army/fed', data: { power, eaten: meal.eaten, hungry: meal.hungry } satisfies Fed });
        for (const regiment of meal.died) events.push({ type: 'army/died', data: { power, regiment, reason: 'голод' } satisfies Died });
        const after = new Map(meal.regiments.map((r) => [r.id, r]));
        regiments = regiments.flatMap((r) => (eats(r, power) ? (after.get(r.id) ?? []) : r));
      }
      return { state: { regiments }, events };
    },
  },
});
