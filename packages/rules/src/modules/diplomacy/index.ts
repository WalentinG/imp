// diplomacy — державы и малые страны на карте (А1–А16).
// Фаза 0: запоминает план помощи, просит у склада деньги на представительства и помощь. Дипломатия: присоединения.
// Сводка: меняет отношения, потом открывает оплаченные представительства.
// Проверки приказов — checks.ts, счёт отношений — relations.ts.

import type { DeepReadonly, GameEvent, Order, PowerId } from '../../core/index.ts';
import { GIFTS, MISSIONS, MISSION_COST, type Mission } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { minorsOnMap } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { DIPLOMACY, type AidPlan, type Aided, type DiplomacyState, type Joined, type Opened, type Relation, type Ties } from './api.ts';
import { checkAid, checkConsulate, checkEmbassy, checkJoin } from './checks.ts';
import { fromDeals, penalty } from './relations.ts';

const claimId = (what: string, power: PowerId, minor: string): string => `${DIPLOMACY}:${what}:${power}:${minor}`;
const dropped = (order: Order, reason: string): GameEvent => ({ type: 'diplomacy/orderDropped', data: { order, reason } });

/** Раздел 7: из двух одинаковых приказов державы об одной стране действует первый, из двух `aid` — тоже. */
const isFirst = (order: Order, i: number, orders: readonly Order[]): boolean =>
  orders.findIndex((o) => o.power === order.power && o.order === order.order && (o.order === 'aid' || o.minor === order.minor)) === i;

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

/** А12: принятое приглашение исполняется всегда, поэтому ушедшие страны известны уже в фазе 0. */
const joins = (orders: readonly Order[]): Joined[] =>
  orders.filter((o, i) => o.order === 'join' && isFirst(o, i, orders)).map(({ power, minor }) => ({ power, minor: minor as string }));

/** Записи без ушедших стран. */
const without = <T>(ties: Ties<T>, gone: readonly Joined[]): Ties<T> =>
  Object.fromEntries(Object.entries(ties).map(([power, tie]) => [power, Object.fromEntries(Object.entries(tie).filter(([minor]) => !gone.some((j) => j.minor === minor)))]));

/** А8: подарки этого хода по планам всех держав. */
const gifts = (aid: DeepReadonly<DiplomacyState['aid']>): Aided[] =>
  Object.entries(aid).flatMap(([power, plan]) => Object.entries(plan).map(([minor, sum]) => ({ power, minor, sum })));

export const diplomacy = defineModule<DiplomacyState>({
  id: DIPLOMACY,

  init: ({ settings }) => {
    const each = <T>(tie: () => Record<string, T>): Ties<T> => Object.fromEntries(settings.powers.map((p) => [p, tie()]));
    return { relations: each(() => Object.fromEntries(minorsOnMap(settings).map((m) => [m, 0]))), missions: each(() => ({})), aid: each(() => ({})) };
  },

  orders: { consulate: checkConsulate, embassy: checkEmbassy, aid: checkAid, join: checkJoin },

  phases: {
    orders: ({ self, orders }) => {
      const gone = joins(orders);
      const left = (o: Opening): boolean => gone.some((j) => j.minor === o.minor);
      const plans = { ...self.aid } as DiplomacyState['aid'];
      for (const order of orders.filter(isFirst)) if (order.order === 'aid') plans[order.power] = { ...(order.plan as AidPlan) };
      const aid = without(plans, gone); // А14: за ушедшую страну не платят
      return {
        state: { ...(self as DiplomacyState), aid },
        events: [
          ...orders.filter((o, i) => !isFirst(o, i, orders)).map((o) => dropped(o, 'такой приказ уже отдан')),
          ...openings(orders).map((o) => (left(o) ? dropped(o.order, 'страна присоединилась в этот ход') : claim(o.claim, o.power, MISSION_COST[o.mission]))),
          ...gifts(aid).map((g) => claim(claimId('aid', g.power, g.minor), g.power, { money: g.sum })),
        ],
      };
    },

    diplomacy: ({ self, orders }) => {
      const gone = joins(orders);
      if (!gone.length) return {};
      return {
        state: { relations: without(self.relations, gone), missions: without(self.missions, gone), aid: without(self.aid, gone) },
        events: gone.map((data) => ({ type: 'diplomacy/joined', data })),
      };
    },

    summary: ({ self, orders, events }) => {
      const state = structuredClone(self) as DiplomacyState;
      const out: GameEvent[] = [];
      const given = gifts(self.aid).filter((g) => granted(events, claimId('aid', g.power, g.minor)));
      out.push(...given.map((data) => ({ type: 'diplomacy/aided', data })));
      const gift = (power: PowerId, minor: string): number => GIFTS.get(given.find((g) => g.power === power && g.minor === minor)?.sum ?? 0) ?? 0;
      for (const [power, ties] of Object.entries(state.relations)) {
        const lost = penalty(events, power);
        for (const [minor, from] of Object.entries(ties)) {
          const to = Math.max(0, from + fromDeals(self, events, power, minor) + gift(power, minor) - lost);
          ties[minor] = to;
          if (to !== from) out.push({ type: 'diplomacy/relation', data: { power, minor, from, to } satisfies Relation });
        }
      }
      for (const { order, power, minor, mission, claim } of openings(orders))
        if (granted(events, claim)) {
          state.missions[power]![minor] = mission;
          out.push({ type: 'diplomacy/opened', data: { power, minor, mission } satisfies Opened });
        } else if (minor in state.relations[power]!) out.push(dropped(order, 'не хватило денег')); // об ушедшей стране сказано в фазе 0
      return { state, events: out };
    },
  },
});
