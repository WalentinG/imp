// diplomacy — державы и малые страны на карте (А1–А16), война и мир (Ю1–Ю4, Ю7), павшие страны (Э6, Э8).
// Фаза 0: запоминает план помощи, просит у склада деньги на представительства и помощь. Дипломатия: присоединения, войны, мир.
// Союзы — alliance.ts, присоединение держав — union.ts. Сводка: забывает павшие страны, меняет отношения, потом открывает оплаченные представительства.
// Настройки: modules.diplomacy = { extra: { spain: 10 } } — отношения державы со всеми малыми странами на старте (Ъ31).
// Нападение на племя — raid.ts, на кого можно нападать — attack.ts. Проверки приказов — checks.ts, война и мир — war.ts, счёт отношений — relations.ts.

import type { DeepReadonly, GameEvent, Order, PowerId } from '../../core/index.ts';
import { GIFTS, MISSIONS, MISSION_COST, type Mission } from '../../content/index.ts';
import { defineModule, extras } from '../../engine/index.ts';
import { POLITICS, UNITED, fallenIn, ifPlaying, minorsOnMap, newWorld, playing, tribesOnMap, unitedIn, type Freed, type PoliticsState } from '../politics/api.ts';
import { claim, granted, type Claim } from '../stock/api.ts';
import { TECHNOLOGY, scienceAtStart, type TechnologyState } from '../technology/api.ts';
import { DIPLOMACY, type AidPlan, type Aided, type DiplomacyState, type Joined, type Opened, type Relation, type Ties } from './api.ts';
import { checkAlly, checkLeave } from './alliance.ts';
import { checkAid, checkConsulate, checkEmbassy, checkJoin } from './checks.ts';
import { fromDeals, fromPact, penalty, startRelations } from './relations.ts';
import { checkDefend } from './defend.ts';
import { checkPact } from './pact.ts';
import { warPrice } from './price.ts';
import { breaches, estrange, raidPenalty, raided, raidsIn } from './raid.ts';
import { moveStanding, startStanding, withoutFallen } from './standing.ts';
import { GONE, dropped, isFirst, joins, without, wars } from './shared.ts';
import { diplomacyPhase } from './steps.ts';
import { checkAbsorb, checkYield } from './union.ts';
import { checkPeace, checkWar } from './war.ts';

const claimId = (what: string, power: PowerId, minor: string): string => `${DIPLOMACY}:${what}:${power}:${minor}`;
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

/** Э6, Э8, Ы33: павших стран и присоединённых держав в дипломатии нет: ни отношений, ни представительств, ни войн с предложениями мира. */
const forget = (state: DiplomacyState, fallen: readonly string[]): DiplomacyState => {
  const alive = (pair: [string, string]): boolean => !pair.some((country) => fallen.includes(country));
  return {
    relations: without(state.relations, fallen), missions: without(state.missions, fallen), aid: without(state.aid, fallen),
    wars: state.wars.filter(alive), offers: state.offers.filter(alive), pacts: state.pacts.filter(alive), standing: withoutFallen(state.standing, fallen),
    alliances: state.alliances.filter((key) => !key.split('|').some((power) => fallen.includes(power))), proposals: state.proposals.filter(alive),
    unions: state.unions.filter(alive), pleas: state.pleas.filter(alive),
    calls: state.calls.filter((c) => ![c.ally, c.victim, c.attacker].some((country) => fallen.includes(country))),
  };
};

/** А8: подарки этого хода по планам всех держав. */
const gifts = (aid: DeepReadonly<DiplomacyState['aid']>): Aided[] =>
  Object.entries(aid).flatMap(([power, plan]) => Object.entries(plan).map(([minor, sum]) => ({ power, minor, sum })));

export interface DiplomacySettings {
  readonly extra?: Readonly<Record<PowerId, number>>;
}

export const diplomacy = defineModule<DiplomacyState>({
  id: DIPLOMACY,

  init: ({ settings }) => {
    const each = <T>(tie: () => Record<string, T>): Ties<T> => Object.fromEntries(settings.powers.map((p) => [p, tie()]));
    return { relations: startRelations(settings), missions: each(() => ({})), aid: each(() => ({})), wars: [], offers: [], pacts: [], standing: startStanding(settings.powers), alliances: [], proposals: [], calls: [], pleas: [], unions: [] };
  },

  orders: ifPlaying({ consulate: checkConsulate, embassy: checkEmbassy, aid: checkAid, join: checkJoin, war: checkWar, peace: checkPeace, pact: checkPact, ally: checkAlly, leave: checkLeave, defend: checkDefend, absorb: checkAbsorb, yield: checkYield }),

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

    diplomacy: diplomacyPhase,

    summary: ({ self, board, orders, events, settings, read }) => {
      const fallen = fallenIn(events);
      const state = forget(structuredClone(self) as DiplomacyState, fallen);
      const out: GameEvent[] = [];
      const given = gifts(self.aid).filter((g) => granted(events, claimId('aid', g.power, g.minor)));
      out.push(...given.map((data) => ({ type: 'diplomacy/aided', data })));
      const gift = (power: PowerId, minor: string): number => GIFTS.get(given.find((g) => g.power === power && g.minor === minor)?.sum ?? 0) ?? 0;
      const overseas = newWorld(settings);
      const tribes = tribesOnMap(settings);
      const raids = raidsIn(events, settings); // Й18
      const broken = breaches(self, raids);
      estrange(state, raids);
      out.push(...broken);
      const price = warPrice(self, [...events, ...broken], settings.powers, scienceAtStart(read<TechnologyState>(TECHNOLOGY), events));
      for (const [power, ties] of Object.entries(state.relations)) {
        const lost = penalty(events, power, overseas);
        const feared = raidPenalty(events, settings, power); // Й19
        for (const [minor, from] of Object.entries(ties)) {
          const to = raided(raids, power, minor) ? 0 : Math.max(0, from + fromDeals(self, events, power, minor) + gift(power, minor) + fromPact(events, power, minor) - lost - (tribes.includes(minor) ? feared : 0) + (price.relations[power]?.[minor] ?? 0));
          ties[minor] = to;
          if (to !== from) out.push({ type: 'diplomacy/relation', data: { power, minor, from, to } satisfies Relation });
        }
      }
      // Й44: хозяин пал — колония снова племя, отношения с ней у всех с нуля.
      for (const { data } of events.filter((e) => e.type === 'politics/freed'))
        for (const power of playing(board, settings, read<PoliticsState>(POLITICS))) state.relations[power]![(data as Freed).tribe] = 0;
      out.push(...moveStanding(state, events, price, overseas));
      for (const { order, power, minor, mission, claim } of openings(orders)) {
        if (!events.some((e) => e.type === 'stock/claim' && (e.data as Claim).id === claim)) continue; // отпало ещё в фазе 0
        if ([power, minor].some((country) => fallen.includes(country))) out.push(dropped(order, unitedIn(events).includes(power) ? UNITED : 'страна пала в этот ход'));
        else if (!(minor in (state.relations[power] ?? {}))) out.push(dropped(order, GONE)); // страну в этот же ход взял заступник
        else if (raided(raids, power, minor)) out.push(dropped(order, 'на племя напали в этот ход'));
        else if (granted(events, claim)) {
          state.missions[power]![minor] = mission;
          out.push({ type: 'diplomacy/opened', data: { power, minor, mission } satisfies Opened });
        } else out.push(dropped(order, 'не хватило денег'));
      }
      return { state, events: out };
    },
  },
});
