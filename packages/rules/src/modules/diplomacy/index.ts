// diplomacy — державы и малые страны на карте (А1–А7).
// Фаза 0: просит у склада деньги. Сводка: меняет отношения, потом открывает оплаченные представительства.
// Проверки приказов — checks.ts, счёт отношений — relations.ts.

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import { MISSIONS, MISSION_COST, type Mission } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { minorsOnMap } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { DIPLOMACY, type DiplomacyState, type Opened, type Relation, type Ties } from './api.ts';
import { checkConsulate, checkEmbassy } from './checks.ts';
import { fromDeals } from './relations.ts';

const claimId = (what: string, power: PowerId, minor: string): string => `${DIPLOMACY}:${what}:${power}:${minor}`;
const dropped = (order: Order, reason: string): GameEvent => ({ type: 'diplomacy/orderDropped', data: { order, reason } });

/** Раздел 7: из двух одинаковых приказов державы об одной стране действует первый. */
const isFirst = (order: Order, i: number, orders: readonly Order[]): boolean =>
  orders.findIndex((o) => o.power === order.power && o.order === order.order && o.minor === order.minor) === i;

interface Opening extends Opened {
  readonly order: Order;
  readonly claim: string;
}
/** Представительства, которые заказаны в этот ход, без повторов. */
const openings = (orders: readonly Order[]): Opening[] =>
  orders
    .filter((o, i) => (MISSIONS as readonly string[]).includes(o.order) && isFirst(o, i, orders))
    .map((order) => {
      const [power, minor, mission] = [order.power, order.minor as string, order.order as Mission];
      return { order, power, minor, mission, claim: claimId(mission, power, minor) };
    });

export const diplomacy = defineModule<DiplomacyState>({
  id: DIPLOMACY,

  init: ({ settings }) => {
    const each = <T>(tie: () => Record<string, T>): Ties<T> => Object.fromEntries(settings.powers.map((p) => [p, tie()]));
    return { relations: each(() => Object.fromEntries(minorsOnMap(settings).map((m) => [m, 0]))), missions: each(() => ({})) };
  },

  orders: { consulate: checkConsulate, embassy: checkEmbassy },

  phases: {
    orders: ({ orders }) => ({
      events: [
        ...orders.filter((o, i) => !isFirst(o, i, orders)).map((o) => dropped(o, 'такой приказ уже отдан')),
        ...openings(orders).map((o) => claim(o.claim, o.power, MISSION_COST[o.mission])),
      ],
    }),

    summary: ({ self, orders, events }) => {
      const state = structuredClone(self) as DiplomacyState;
      const out: GameEvent[] = [];
      for (const [power, ties] of Object.entries(state.relations))
        for (const [minor, from] of Object.entries(ties)) {
          const to = from + fromDeals(self, events, power, minor);
          ties[minor] = to;
          if (to !== from) out.push({ type: 'diplomacy/relation', data: { power, minor, from, to } satisfies Relation });
        }
      for (const { order, power, minor, mission, claim } of openings(orders))
        if (granted(events, claim)) {
          state.missions[power]![minor] = mission;
          out.push({ type: 'diplomacy/opened', data: { power, minor, mission } satisfies Opened });
        } else out.push(dropped(order, 'не хватило денег'));
      return { state, events: out };
    },
  },
});
