// Заступничество (Ы23–Ы28): просьбы малых стран, приказ `defend`, присоединение к заступнику.

import { OK, no, type GameEvent, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { DEFEND_RELATION } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { turnOrder } from '../trade/api.ts';
import { DIPLOMACY, atWar, missionOf, relationOf, type DiplomacyState, type Joined, type Pleaded } from './api.ts';
import { closed } from './checks.ts';
import { dropped, GONE, without } from './shared.ts';
import { declare } from './war.ts';

/** { order: 'defend', minor: 'alba' } */
export function checkDefend(order: Order, ctx: ReadCtx): Verdict {
  const minor = order.minor as string;
  const state = ctx.read<DiplomacyState>(DIPLOMACY);
  if (!state.pleas.some(([m]) => m === minor)) return no('страна не просит защиты');
  const shut = closed(ctx, order.power, minor);
  if (shut) return no(shut);
  if (missionOf(state, order.power, minor) !== 'embassy') return no('нет посольства');
  const now = relationOf(state, order.power, minor);
  return now < DEFEND_RELATION ? no(`отношения ${now}, а нужно ${DEFEND_RELATION}`) : OK;
}

/** Страна присоединилась: у неё ни отношений, ни представительств, ни пактов, ни войн (А14). Меняет `state`. */
export function release(state: DiplomacyState, minor: string): void {
  state.relations = without(state.relations, [minor]);
  state.missions = without(state.missions, [minor]);
  state.aid = without(state.aid, [minor]);
  state.wars = state.wars.filter(([, to]) => to !== minor);
  state.pacts = state.pacts.filter(([, m]) => m !== minor);
  state.pleas = state.pleas.filter(([m]) => m !== minor);
}

/**
 * Ы25–Ы28: заступничество хода. Страна выбирает того, с кем отношения лучше, при равных — по очереди Б3; остальные приказы отпадают.
 * Она присоединяется к заступнику, а он объявляет войну всем державам, которые с ней воюют. Меняет `state`.
 */
export function defend(state: DiplomacyState, orders: readonly Order[], powers: readonly PowerId[], turn: number): GameEvent[] {
  const events: GameEvent[] = [];
  const row = turnOrder(powers, turn);
  for (const minor of new Set(orders.map((o) => o.minor as string))) {
    const asked = orders.filter((o) => o.minor === minor);
    const attackers = state.pleas.filter(([m, a]) => m === minor && atWar(state, a, minor));
    const why = (o: Order): string | null => (!(minor in (state.relations[o.power] ?? {})) ? GONE : atWar(state, o.power, minor) ? 'война объявлена в этот ход' : attackers.length ? null : 'мир');
    const fit = asked.filter((o) => !why(o));
    events.push(...asked.filter((o) => why(o)).map((o) => dropped(o, why(o)!)));
    const best = fit.sort((a, b) => relationOf(state, b.power, minor) - relationOf(state, a.power, minor) || row.indexOf(a.power) - row.indexOf(b.power))[0];
    if (!best) continue;
    events.push(...fit.filter((o) => o !== best).map((o) => dropped(o, 'страна выбрала другого')));
    const foes = state.wars.filter(([, to]) => to === minor).map(([from]) => from).filter((from) => from !== best.power && !atWar(state, best.power, from));
    release(state, minor);
    events.push({ type: 'diplomacy/joined', data: { power: best.power, minor } satisfies Joined });
    events.push(...declare(state, foes.map((to) => ({ power: best.power, order: 'war', to })), 'defence'));
  }
  return events;
}

/** Ы23: новые просьбы — от стран, на которые в этот ход объявили войну и которые ещё независимы. Заменяет `state.pleas`. */
export function plead(state: DiplomacyState, wars: readonly GameEvent[]): GameEvent[] {
  const events: GameEvent[] = [];
  state.pleas = [];
  for (const { type, data } of wars) {
    const { power: attacker, to: minor } = data as { power: PowerId; to: string };
    if (type !== 'diplomacy/war' || !Object.values(state.relations).some((tie) => minor in tie)) continue;
    state.pleas.push([minor, attacker]);
    events.push({ type: 'diplomacy/pleaded', data: { minor, attacker } satisfies Pleaded });
  }
  return events;
}
