// diplomacy — державы и малые страны на карте (А1–А16), война и мир (Ю1–Ю4, Ю7), павшие страны (Э6, Э8).
// Фаза 0: запоминает план помощи, просит у склада деньги на представительства и помощь. Дипломатия: присоединения, войны, мир.
// Союзы — alliance.ts. Сводка: забывает павшие страны, меняет отношения, потом открывает оплаченные представительства.
// Проверки приказов — checks.ts, война и мир — war.ts, счёт отношений — relations.ts.

import type { DeepReadonly, GameEvent, Order, PowerId } from '../../core/index.ts';
import { GIFTS, MISSIONS, MISSION_COST, type Mission } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { fallenIn, ifPlaying, minorsOnMap } from '../politics/api.ts';
import { claim, granted, type Claim } from '../stock/api.ts';
import { DIPLOMACY, type AidPlan, type Aided, type DiplomacyState, type Joined, type Opened, type Relation, type Ties } from './api.ts';
import { checkAlly, checkLeave, parted, unite } from './alliance.ts';
import { judge, summon } from './calls.ts';
import { checkAid, checkConsulate, checkEmbassy, checkJoin } from './checks.ts';
import { fromDeals, fromPact, penalty } from './relations.ts';
import { checkPact, settle } from './pact.ts';
import { warPrice } from './price.ts';
import { moveStanding, startStanding, withoutFallen } from './standing.ts';
import { checkPeace, checkWar, declare, reconcile } from './war.ts';

const claimId = (what: string, power: PowerId, minor: string): string => `${DIPLOMACY}:${what}:${power}:${minor}`;
const GONE = 'страна присоединилась в этот ход';
const dropped = (order: Order, reason: string): GameEvent => ({ type: 'diplomacy/orderDropped', data: { order, reason } });

/** Из двух одинаковых приказов державы об одной стране действует первый, из двух `aid` — тоже. */
const isFirst = (order: Order, i: number, orders: readonly Order[]): boolean =>
  orders.findIndex((o) => o.power === order.power && o.order === order.order && (o.order === 'aid' || (o.minor === order.minor && o.to === order.to))) === i;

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

/** Ю1: объявления войны этого хода; ушедшей стране войну уже не объявить. */
const wars = (orders: readonly Order[], gone: readonly Joined[]): Order[] =>
  orders.filter((o, i) => o.order === 'war' && isFirst(o, i, orders) && !gone.some((j) => j.minor === o.to));

/** Записи без ушедших и павших стран; у павшей державы записей не остаётся. */
const without = <T>(ties: Ties<T>, gone: readonly string[]): Ties<T> =>
  Object.fromEntries(Object.entries(ties).map(([power, tie]) => [power, Object.fromEntries(Object.entries(tie).filter(([minor]) => !gone.includes(minor) && !gone.includes(power)))]));

/** Э6, Э8: павших стран в дипломатии нет: ни отношений, ни представительств, ни войн с предложениями мира. */
const forget = (state: DiplomacyState, fallen: readonly string[]): DiplomacyState => {
  const alive = (pair: [string, string]): boolean => !pair.some((country) => fallen.includes(country));
  return {
    relations: without(state.relations, fallen), missions: without(state.missions, fallen), aid: without(state.aid, fallen),
    wars: state.wars.filter(alive), offers: state.offers.filter(alive), pacts: state.pacts.filter(alive), standing: withoutFallen(state.standing, fallen),
    alliances: state.alliances.filter((key) => !key.split('|').some((power) => fallen.includes(power))), proposals: state.proposals.filter(alive),
    calls: state.calls.filter((c) => ![c.ally, c.victim, c.attacker].some((country) => fallen.includes(country))),
  };
};

/** А8: подарки этого хода по планам всех держав. */
const gifts = (aid: DeepReadonly<DiplomacyState['aid']>): Aided[] =>
  Object.entries(aid).flatMap(([power, plan]) => Object.entries(plan).map(([minor, sum]) => ({ power, minor, sum })));

export const diplomacy = defineModule<DiplomacyState>({
  id: DIPLOMACY,

  init: ({ settings }) => {
    const each = <T>(tie: () => Record<string, T>): Ties<T> => Object.fromEntries(settings.powers.map((p) => [p, tie()]));
    return { relations: each(() => Object.fromEntries(minorsOnMap(settings).map((m) => [m, 0]))), missions: each(() => ({})), aid: each(() => ({})), wars: [], offers: [], pacts: [], standing: startStanding(settings.powers), alliances: [], proposals: [], calls: [] };
  },

  orders: ifPlaying({ consulate: checkConsulate, embassy: checkEmbassy, aid: checkAid, join: checkJoin, war: checkWar, peace: checkPeace, pact: checkPact, ally: checkAlly, leave: checkLeave }),

  phases: {
    orders: ({ self, orders }) => {
      const gone = joins(orders);
      const start = wars(orders, gone);
      const left = (o: { minor: string }): boolean => gone.some((j) => j.minor === o.minor);
      const enemy = (power: PowerId, minor: string): boolean => start.some((w) => w.power === power && w.to === minor);
      const why = (o: Opening): string | null => (left(o) ? GONE : enemy(o.power, o.minor) ? 'война объявлена в этот ход' : null);
      const plans = { ...self.aid } as DiplomacyState['aid'];
      for (const order of orders.filter(isFirst)) if (order.order === 'aid') plans[order.power] = { ...(order.plan as AidPlan) };
      const aid = without(plans, gone.map((j) => j.minor)); // А14: за ушедшую страну не платят
      for (const { power, to } of start) delete aid[power]![to as string]; // Ю7
      return {
        state: { ...(self as DiplomacyState), aid },
        events: [
          ...orders.filter((o, i) => !isFirst(o, i, orders)).map((o) => dropped(o, 'такой приказ уже отдан')),
          ...orders.filter((o, i) => o.order === 'war' && isFirst(o, i, orders) && !start.includes(o)).map((o) => dropped(o, GONE)),
          ...openings(orders).map((o) => (why(o) ? dropped(o.order, why(o)!) : claim(o.claim, o.power, MISSION_COST[o.mission]))),
          ...gifts(aid).map((g) => claim(claimId('aid', g.power, g.minor), g.power, { money: g.sum })),
        ],
      };
    },

    // Порядок: присоединения, объявления войны, мир.
    diplomacy: ({ self, orders, settings }) => {
      const gone = joins(orders);
      const left = gone.map((j) => j.minor);
      const kept = structuredClone(self) as DiplomacyState;
      const state: DiplomacyState = {
        ...kept,
        relations: without(kept.relations, left),
        missions: without(kept.missions, left),
        aid: without(kept.aid, left),
        wars: kept.wars.filter(([, to]) => !left.includes(to)),
        pacts: kept.pacts.filter(([, minor]) => !left.includes(minor)),
      };
      const start = wars(orders, gone);
      const pact = (o: Order): string | null => (left.includes(o.minor as string) ? GONE : start.some((w) => w.power === o.power && w.to === o.minor) ? 'война объявлена в этот ход' : null);
      const first = (name: string): Order[] => orders.filter((o, i) => o.order === name && isFirst(o, i, orders));
      const old = state.calls; // Ы16: вызовы прошлого хода ждут ответа до шага 6
      const declared = declare(state, start);
      state.calls = [];
      const fighting = state.wars.map(([a, b]): [string, string] => [a, b]);
      const peace = orders.filter((o, i) => o.order === 'peace' && isFirst(o, i, orders) && !gone.some((j) => j.minor === o.to));
      return {
        state,
        events: [
          ...gone.map((data) => ({ type: 'diplomacy/joined', data })),
          ...declared,
          ...reconcile(state, peace, settings.powers),
          ...parted(state, fighting),
          ...judge(state, old),
          ...summon(state, declared, settings.powers),
          ...unite(state, first('leave'), first('ally')),
          ...settle(state, orders.filter((o, i) => o.order === 'pact' && isFirst(o, i, orders)), pact),
        ],
      };
    },

    summary: ({ self, orders, events, settings }) => {
      const fallen = fallenIn(events);
      const state = forget(structuredClone(self) as DiplomacyState, fallen);
      const out: GameEvent[] = [];
      const given = gifts(self.aid).filter((g) => granted(events, claimId('aid', g.power, g.minor)));
      out.push(...given.map((data) => ({ type: 'diplomacy/aided', data })));
      const gift = (power: PowerId, minor: string): number => GIFTS.get(given.find((g) => g.power === power && g.minor === minor)?.sum ?? 0) ?? 0;
      const price = warPrice(self, events, settings.powers);
      for (const [power, ties] of Object.entries(state.relations)) {
        const lost = penalty(events, power);
        for (const [minor, from] of Object.entries(ties)) {
          const to = Math.max(0, from + fromDeals(self, events, power, minor) + gift(power, minor) + fromPact(events, power, minor) - lost + (price.relations[power]?.[minor] ?? 0));
          ties[minor] = to;
          if (to !== from) out.push({ type: 'diplomacy/relation', data: { power, minor, from, to } satisfies Relation });
        }
      }
      out.push(...moveStanding(state, events, price));
      for (const { order, power, minor, mission, claim } of openings(orders)) {
        if (!events.some((e) => e.type === 'stock/claim' && (e.data as Claim).id === claim)) continue; // отпало ещё в фазе 0
        if ([power, minor].some((country) => fallen.includes(country))) out.push(dropped(order, 'страна пала в этот ход'));
        else if (granted(events, claim)) {
          state.missions[power]![minor] = mission;
          out.push({ type: 'diplomacy/opened', data: { power, minor, mission } satisfies Opened });
        } else out.push(dropped(order, 'не хватило денег'));
      }
      return { state, events: out };
    },
  },
});
