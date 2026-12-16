// technology — наука державы (У1–У14). Фаза 0: запоминает план и просит у склада деньги на каждый проект.
// Фаза research: вклад, бросок, открытие или накопление. Проверка приказа — checks.ts, числа проекта — progress.ts.
//
// Настройки: modules.technology = { known: ['sawMill', …], extra: { spain: ['ironMining'] } } — что все державы
// знают с начала (У14) и что сверх того знают отдельные (Ъ31).

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import type { TechId } from '../../content/index.ts';
import { defineModule, extras } from '../../engine/index.ts';
import { POLITICS, ifPlaying, playing, type PoliticsState } from '../politics/api.ts';
import { claim, granted } from '../stock/api.ts';
import { TECHNOLOGY, type Advanced, type Learned, type ResearchPlan, type Science, type TechnologyState } from './api.ts';
import { checkResearch } from './checks.ts';
import { techHere } from './newWorld.ts';
import { gainOf, restOf } from './progress.ts';

export interface TechnologySettings {
  readonly known?: readonly TechId[];
  readonly extra?: Readonly<Record<PowerId, readonly TechId[]>>;
}

const claimId = (power: PowerId, id: TechId): string => `${TECHNOLOGY}:${power}:${id}`;
const projects = (plan: Readonly<ResearchPlan>): [TechId, number][] => Object.entries(plan) as [TechId, number][];

export const technology = defineModule<TechnologyState>({
  id: TECHNOLOGY,

  init: ({ settings }) => {
    const common = (settings.modules[TECHNOLOGY] as TechnologySettings | undefined)?.known ?? [];
    const more = Object.fromEntries(extras<readonly TechId[]>(settings, TECHNOLOGY));
    for (const id of [common, ...Object.values(more)].flat()) if (!techHere(settings, id)) throw new Error(`technology: нет науки ${id}`);
    return Object.fromEntries(settings.powers.map((p) => [p, { known: [...new Set([...common, ...(more[p] ?? [])])], plan: {}, saved: {} }]));
  },

  orders: ifPlaying({ research: checkResearch }),

  phases: {
    orders: ({ self, orders, board, settings, read }) => {
      const state = { ...self } as TechnologyState;
      const events: GameEvent[] = [];
      const first = (power: PowerId): Order | undefined => orders.find((o) => o.power === power);
      for (const order of orders) if (first(order.power) !== order) events.push({ type: 'technology/orderDropped', data: { order, reason: 'такой приказ уже отдан' } });
      for (const power of playing(board, settings, read<PoliticsState>(POLITICS))) {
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

    research: ({ self, events, board, settings, read, rng }) => {
      const state = { ...self } as TechnologyState;
      const powers = playing(board, settings, read<PoliticsState>(POLITICS));
      const out: GameEvent[] = [];
      for (const power of powers) {
        // У10: что известно самой державе и другим, берётся из self — на начало фазы.
        const { known } = self[power]!;
        const next = structuredClone(self[power]!) as Science;
        for (const [tech, money] of projects(self[power]!.plan)) {
          const paid = granted(events, claimId(power, tech)) ? money : 0;
          const others = powers.filter((p) => self[p]!.known.includes(tech)).length;
          const gain = gainOf(tech, paid, known, others);
          if (!gain) continue;
          const before = next.saved[tech] ?? 0;
          if (rng.int(restOf(tech, before)) < gain) {
            next.known.push(tech);
            delete next.plan[tech];
            delete next.saved[tech];
            out.push({ type: 'technology/learned', data: { power, tech } satisfies Learned });
          } else {
            const saved = before + gain;
            next.saved[tech] = saved;
            out.push({ type: 'technology/advanced', data: { power, tech, paid, gain, saved } satisfies Advanced });
          }
        }
        state[power] = next;
      }
      return { state, events: out };
    },
  },
});
