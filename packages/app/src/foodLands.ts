// Для окна «Еда»: откуда везут еду (по областям, П5, П6), какую еду рабочие возьмут сперва (Е2, Е3) и роскошь обученным (Е8–Е10). DOM нет.
// Области — из `landsOf` (выработка клеток и что не довезти); роскошь — склад и перевозка этого хода, как у движка в `delivery`.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, LUXURIES, WORKERS, WORKER_LEVELS, type Good, type WorkerLevel } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import type { FoodBudget, Food } from './foodBudget.ts';
import { arriving, haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, type PoliticsState } from '@imp/rules/modules/politics';
import { portsOf } from '@imp/rules/modules/transport';
import { landsOf } from './lands.ts';

export interface FoodLand {
  readonly name: string;
  readonly capital: boolean;
  readonly cell: { x: number; y: number } | undefined;
  /** Еда области: сколько дадут клетки и сколько из этого не довезти (нет пути или мал уровень). */
  readonly goods: readonly { readonly good: Food; readonly made: number; readonly stuck: number }[];
}

const isFood = (good: Good): good is Food => (FOODS as readonly Good[]).includes(good);

/** К7: рыба портов по областям — море и река рядом с портом дают по 1. */
function portFish(seen: Game, me: PowerId): Map<number, number> {
  const { board, state } = seen;
  const by = new Map<number, number>();
  for (const port of portsOf(board, state.modules[POLITICS] as PoliticsState, state.modules[CIVILIANS] as CiviliansState, me)) {
    const fish = [port, ...board.cells[port]!.neighbors].filter((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river).length;
    const { province } = board.cells[port]!;
    by.set(province, (by.get(province) ?? 0) + fish);
  }
  return by;
}

/** Свои области, что дают еду: клетки (П5, П6) и рыба портов (К7). Порядок — как в «Землях»: сперва столица. */
export function foodLands(seen: Game, me: PowerId): FoodLand[] {
  const fish = portFish(seen, me);
  return landsOf(seen, me).map((land) => {
    const goods = land.goods.flatMap((g) => (isFood(g.good) ? [{ good: g.good, made: g.made, stuck: g.stuck }] : []));
    const caught = fish.get(land.province) ?? 0;
    const was = goods.find((g) => g.good === 'fish');
    const all = !caught ? goods : was ? goods.map((g) => (g === was ? { ...g, made: g.made + caught } : g)) : [...goods, { good: 'fish' as Food, made: caught, stuck: 0 }];
    return { name: land.name, capital: land.capital, cell: land.cell, goods: all };
  }).filter((land) => land.goods.length > 0);
}

/** Е2, Е3: какую еду рабочие возьмут первой — ту привезённую, которой больше; не везут — ту, которой больше на складе; при равенстве — по порядку FOODS. Еды нет — `null`. */
export function firstFood(budget: FoodBudget): Food | null {
  const pick = (of: (r: FoodBudget['rows'][number]) => number): Food | null => {
    const best = budget.rows.reduce((a, b) => (of(b) > of(a) ? b : a));
    return of(best) > 0 ? best.good : null;
  };
  return pick((r) => r.coming) ?? pick((r) => r.stock);
}

export interface Luxury {
  readonly level: WorkerLevel;
  readonly good: Good;
  /** Обученных этого уровня — каждому 1 роскошь за ход. */
  readonly need: number;
  /** Своей роскоши на складе и в перевозке этого хода. */
  readonly have: number;
}

/** Е8–Е10: обученные и их роскошь; `short` — скольким не хватит никакой (заболеют). */
export function luxuryOf(seen: Game, draft: Draft, me: PowerId): { readonly rows: readonly Luxury[]; readonly short: number } {
  const workers = industry(seen).workers[me]!;
  const shelf = shelfOf(seen, me);
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const have = (good: Good): number => (shelf[good] ?? 0) + arriving(haul, good);
  const rows = WORKER_LEVELS.flatMap((level) => {
    const good = WORKERS[level].luxury;
    return good ? [{ level, good, need: workers[level].total, have: have(good) }] : [];
  });
  const need = rows.reduce((n, r) => n + r.need, 0);
  const all = LUXURIES.reduce((n, good) => n + have(good), 0);
  return { rows, short: Math.max(0, need - all) };
}
