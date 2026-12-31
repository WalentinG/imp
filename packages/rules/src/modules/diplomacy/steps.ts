// Фаза `diplomacy` по шагам раздела 8 свода «Договоры»: присоединения, войны, мир, заступничество, союзы, вызовы, присоединение держав, пакты.

import type { GameEvent, Order } from '../../core/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { parted, unite } from './alliance.ts';
import type { DiplomacyState, Pact } from './api.ts';
import { judge, summon } from './calls.ts';
import { defend, plead } from './defend.ts';
import { pactDropped, settle } from './pact.ts';
import { isFirst, joins, without, wars } from './shared.ts';
import { absorb } from './union.ts';
import { declare, reconcile } from './war.ts';

export function diplomacyPhase({ self, orders, settings, turn }: PhaseCtx<DiplomacyState>): { state: DiplomacyState; events: GameEvent[] } {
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
    pleas: kept.pleas.filter(([minor]) => !left.includes(minor)),
  };
  const first = (name: string): Order[] => orders.filter((o, i) => o.order === name && isFirst(o, i, orders));
  const start = wars(orders, gone);
  const old = state.calls; // Ы16: вызовы прошлого хода ждут ответа до шага 6
  const declared = declare(state, start);
  state.calls = [];
  const fighting = state.wars.map(([a, b]): [string, string] => [a, b]);
  const peace = first('peace').filter((o) => !gone.some((j) => j.minor === o.to));
  const events: GameEvent[] = [...gone.map((data) => ({ type: 'diplomacy/joined', data })), ...declared, ...reconcile(state, peace, settings.powers)];
  const defended = defend(state, first('defend'), settings.powers, turn);
  events.push(...defended, ...parted(state, fighting), ...judge(state, old), ...summon(state, [...declared, ...defended], settings.powers));
  events.push(...unite(state, first('leave'), first('ally'), settings.powers));
  // Ы32: что держава сделала на шагах 1–8, остаётся, остальные её приказы отпадают; её войны и договоры забывает сводка.
  const union = absorb(state, first('absorb'), first('yield'));
  const attacks = declared.filter((e) => !union.gone.includes((e.data as Pact).power));
  events.push(...union.events, ...settle(state, first('pact'), pactDropped(left, start, union.gone)), ...plead(state, attacks));
  return { state, events };
}
