// industry — материалы, труд и рабочие (Р1–Р8, Л1–Л11, Е1–Е12, Х1–Х4).
//
// Фаза 0: запоминает план, делит труд, просит у склада оплату обучения, найма и сырья.
// Производство: объявляет приход сделанного. Поступление: кормит рабочих, потом применяет
// оплаченные обучение и наём. Проверки — checks.ts, выпуск — produce.ts, еда — feed.ts.
//
// Настройки: modules.industry = { recipes: ['lumber', …], maxWorkerLevel: 1–4 } — что открыто
// до этапа науки (Р6, Л10).

import type { GameEvent, Order, PowerId } from '../../core/index.ts';
import {
  DEFAULT_MAX_WORKER_LEVEL,
  RECIPES,
  RECIPE_IDS,
  START_PEASANTS,
  WORKERS,
  WORKER_LEVELS,
  isRecipe,
  type Bundle,
  type RecipeId,
  type WorkerLevel,
} from '../../content/index.ts';
import { defineModule } from '../../engine/index.ts';
import { STOCK, claim, deposit, granted, type Deposit, type StockState } from '../stock/api.ts';
import { INDUSTRY, laborOf, type Crew, type IndustryState, type Plan, type Workers } from './api.ts';
import { sum, times } from './bundle.ts';
import { TRAINED, below, checkProduce, checkRecruit, checkTrain } from './checks.ts';
import { feed } from './feed.ts';
import { runs } from './produce.ts';

export interface IndustrySettings {
  readonly recipes?: readonly RecipeId[];
  readonly maxWorkerLevel?: number;
}

const claimId = (what: string, power: PowerId, of = ''): string => `${INDUSTRY}:${what}:${power}:${of}`;

/** Раздел 8: из двух одинаковых приказов державы действует первый. */
const first = (orders: readonly Order[], power: PowerId, name: string): Order | undefined => orders.find((o) => o.power === power && o.order === name);

/** Кого учат в этот ход: уровень, на который учат, и сколько. */
function lessons(orders: readonly Order[], power: PowerId): { level: WorkerLevel; count: number }[] {
  const plan = (first(orders, power, 'train')?.plan ?? {}) as Partial<Record<WorkerLevel, number>>;
  return TRAINED.map((level) => ({ level, count: plan[level] ?? 0 })).filter(({ count }) => count > 0);
}

/** Л6, Л9: переводит рабочих на уровень выше; больные идут первыми и остаются больными. */
function promote(workers: Workers, to: WorkerLevel, n: number): number {
  const from = workers[below(to)];
  const total = Math.min(n, from.total);
  const sick = Math.min(total, from.sick);
  from.total -= total;
  from.sick -= sick;
  workers[to].total += total;
  workers[to].sick += sick;
  return total;
}

/** Привезённое державе в этот ход, без сделанного ею самой (Е9, Р5). */
function broughtTo(events: readonly GameEvent[], power: PowerId): Bundle {
  const goods = (type: string): Bundle[] => events.filter((e) => e.type === type && (e.data as Deposit).power === power).map((e) => (e.data as Deposit).goods);
  return sum([...goods('stock/deposit'), ...goods('industry/produced').map((made) => times(made, -1))]);
}

export const industry = defineModule<IndustryState>({
  id: INDUSTRY,

  init: ({ settings }) => {
    const given = (settings.modules[INDUSTRY] ?? {}) as IndustrySettings;
    const recipes = given.recipes ?? RECIPE_IDS.filter((id) => RECIPES[id].open);
    for (const id of recipes) if (!isRecipe(id)) throw new Error(`industry: нет рецепта ${id}`);
    const maxWorkerLevel = given.maxWorkerLevel ?? DEFAULT_MAX_WORKER_LEVEL;
    if (!Number.isInteger(maxWorkerLevel) || maxWorkerLevel < 1 || maxWorkerLevel > WORKER_LEVELS.length) throw new Error(`industry: maxWorkerLevel ${maxWorkerLevel}`);
    const crew = (total: number): Crew => ({ total, sick: 0 });
    return {
      workers: Object.fromEntries(settings.powers.map((p) => [p, { peasant: crew(START_PEASANTS), apprentice: crew(0), journeyman: crew(0), master: crew(0) }])),
      plans: Object.fromEntries(settings.powers.map((p) => [p, {}])),
      recipes: [...recipes],
      maxWorkerLevel,
    };
  },

  orders: { produce: checkProduce, recruit: checkRecruit, train: checkTrain },

  phases: {
    orders: ({ self, orders, settings, read }) => {
      const events: GameEvent[] = orders
        .filter((order) => first(orders, order.power, order.order) !== order)
        .map((order) => ({ type: 'industry/orderDropped', data: { order, reason: 'такой приказ уже отдан' } }));
      const plans = { ...self.plans } as Record<PowerId, Plan>;
      for (const power of settings.powers) {
        const training = lessons(orders, power);
        for (const { level, count } of training) events.push(claim(claimId('train', power, level), power, times(WORKERS[level].cost, count)));
        const recruit = first(orders, power, 'recruit');
        if (recruit) events.push(claim(claimId('recruit', power), power, times(WORKERS.peasant.cost, recruit.count as number)));

        const produce = first(orders, power, 'produce');
        if (produce) plans[power] = { ...(produce.plan as Plan) };
        // Х2, Х4: учеников вычитаем сразу, не дожидаясь ответа склада.
        const labor = laborOf(self.workers[power]!, Object.fromEntries(training.map(({ level, count }) => [below(level), count])));
        for (const { recipe, planned, count } of runs(plans[power]!, read<StockState>(STOCK)[power]!, labor)) {
          if (count < planned) events.push({ type: 'industry/cut', data: { power, recipe, planned, count } });
          if (count === 0) continue;
          const id = claimId('produce', power, recipe);
          events.push({ type: 'industry/started', data: { power, recipe, count, claim: id } }, claim(id, power, times(RECIPES[recipe].input, count)));
        }
      }
      return { state: { ...(self as IndustryState), plans }, events };
    },

    production: ({ events, settings }) => {
      const out: GameEvent[] = [];
      const started = events.filter((e) => e.type === 'industry/started').map((e) => e.data as { power: PowerId; recipe: RecipeId; count: number; claim: string });
      for (const power of settings.powers) {
        const goods = sum(started.filter((s) => s.power === power && granted(events, s.claim)).map((s) => ({ [RECIPES[s.recipe].output]: s.count })));
        if (Object.keys(goods).length) out.push({ type: 'industry/produced', data: { power, goods } }, deposit(power, goods));
      }
      return { events: out };
    },

    delivery: ({ self, orders, events, settings, read }) => {
      const out: GameEvent[] = [];
      const all: Record<PowerId, Workers> = {};
      for (const power of settings.powers) {
        const { workers, eaten, died } = feed(self.workers[power]!, broughtTo(events, power), read<StockState>(STOCK)[power]!);
        if (Object.keys(eaten).length) out.push(claim(claimId('food', power), power, eaten));
        out.push({ type: 'industry/fed', data: { power, eaten, died, sick: WORKER_LEVELS.reduce((n, level) => n + workers[level].sick, 0) } });

        // Сверху вниз: иначе новый подмастерье в тот же ход ушёл бы в ремесленники.
        for (const { level, count } of lessons(orders, power).reverse())
          if (granted(events, claimId('train', power, level))) out.push({ type: 'industry/trained', data: { power, level, count: promote(workers, level, count) } });
        if (granted(events, claimId('recruit', power))) {
          const count = first(orders, power, 'recruit')!.count as number;
          workers.peasant.total += count;
          out.push({ type: 'industry/recruited', data: { power, count } });
        }
        all[power] = workers;
      }
      return { state: { ...(self as IndustryState), workers: all }, events: out };
    },
  },
});
