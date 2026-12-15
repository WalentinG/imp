// technology — наука державы (У1–У14). Фаза 0: запоминает план и просит у склада деньги на каждый проект.
// Проверка приказа — checks.ts.
//
// Настройки: modules.technology = { known: ['sawMill', …] } — что все державы знают с начала (У14).

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import { isTech, type TechId } from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { claim } from '../stock/api.ts';
import { TECHNOLOGY, type ResearchPlan, type TechnologyState } from './api.ts';
import { checkResearch } from './checks.ts';

export interface TechnologySettings {
  readonly known?: readonly TechId[];
}

const claimId = (power: PowerId, id: TechId): string => `${TECHNOLOGY}:${power}:${id}`;
const projects = (plan: Readonly<ResearchPlan>): [TechId, number][] => Object.entries(plan) as [TechId, number][];

export const technology = defineModule<TechnologyState>({
  id: TECHNOLOGY,

  init: ({ settings }) => {
    const known = [...new Set((settings.modules[TECHNOLOGY] as TechnologySettings | undefined)?.known ?? [])];
    for (const id of known) if (!isTech(id)) throw new Error(`technology: нет науки ${id}`);
    return Object.fromEntries(settings.powers.map((p) => [p, { known: [...known], plan: {}, saved: {} }]));
  },

  orders: { research: checkResearch },

  phases: {
    orders: ({ self, orders, settings }) => {
      const state = { ...self } as TechnologyState;
      const events: GameEvent[] = [];
      const first = (power: PowerId): Order | undefined => orders.find((o) => o.power === power);
      for (const order of orders) if (first(order.power) !== order) events.push({ type: 'technology/orderDropped', data: { order, reason: 'такой приказ уже отдан' } });
      for (const power of settings.powers) {
        const order = first(power);
        if (order) {
          const plan = { ...(order.plan as ResearchPlan) };
          // У7: накопленное остаётся только у проектов нового плана.
          const saved = Object.fromEntries(Object.entries(state[power]!.saved).filter(([id]) => id in plan));
          state[power] = { ...state[power]!, plan, saved };
        }
        for (const [id, money] of projects(state[power]!.plan)) if (money) events.push(claim(claimId(power, id), power, { money }));
      }
      return { state, events };
    },
  },
});
