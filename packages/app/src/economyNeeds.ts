// Расход на ход — всё, что запланировано, отнимается сразу: `check` смотрит каждый приказ отдельно, а склад один на всех.
// Здесь сумма по таблицам `content`; сколько после неё остаётся — в `economyLimits.ts`. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, REGIMENTS, SHIPS, UNIT_COST, WORKERS, WORKER_LEVELS, type Bundle, type Good, type RecipeId, type RegimentKind, type ShipKind, type WorkerLevel } from '@imp/rules/content';
import { laborOf } from '@imp/rules/modules/industry';
import { STOCK, type Shelf, type StockState } from '@imp/rules/modules/stock';
import type { Draft } from './draft.ts';
import { industry, lessonsOf, planOf } from './economyOrders.ts';
import { turnCosts } from './turnCosts.ts';

export const shelfOf = (seen: Game, me: PowerId): Shelf => (seen.state.modules[STOCK] as StockState)[me]!;

type Tally = Partial<Record<Good, number>>;
const add = (to: Tally, cost: Bundle, times: number): void => {
  for (const [good, n] of Object.entries(cost) as [Good, number][]) if (n * times) to[good] = (to[good] ?? 0) + n * times;
};
const own = (draft: Draft, me: PowerId, order: string) => draft.filter((o) => o.power === me && o.order === order);
const counts = (draft: Draft, me: PowerId, order: string): number => own(draft, me, order).reduce((sum, o) => sum + (o.count as number), 0);

/** Сколько товаров и денег возьмёт ход: план производства, найм, наука, рынок, войска, дипломатия и работы отрядов — всё, что запланировано. */
export function spending(seen: Game, draft: Draft, me: PowerId): Bundle {
  const total: Tally = {};
  for (const [id, n] of Object.entries(planOf(seen, draft, me)) as [RecipeId, number][]) add(total, RECIPES[id].input, n);
  for (const [level, n] of Object.entries(lessonsOf(draft, me)) as [WorkerLevel, number][]) add(total, WORKERS[level].cost, n);
  add(total, WORKERS.peasant.cost, counts(draft, me, 'recruit'));
  add(total, UNIT_COST, own(draft, me, 'hire').length);
  for (const o of own(draft, me, 'enlist')) add(total, REGIMENTS[o.kind as RegimentKind].cost, o.count as number);
  for (const o of own(draft, me, 'build')) add(total, SHIPS[o.kind as ShipKind].cost, o.count as number);
  add(total, turnCosts(seen, draft, me), 1);
  return total;
}

/** Крестьяне, которых заберут полки и корабли черновика: по одному на каждый (Ш3, Щ3). */
export const peasantsAsked = (draft: Draft, me: PowerId): number => counts(draft, me, 'enlist') + counts(draft, me, 'build');

/** Труд на этот ход и труд, которого просит план. Ученики и уходящие крестьяне не работают (Х2, Ш4); `more` — если с завода уйдут ещё и эти. */
export function labor(seen: Game, draft: Draft, me: PowerId, more: Partial<Record<WorkerLevel, number>> = {}): { have: number; asked: number } {
  const workers = industry(seen).workers[me]!;
  const away: Partial<Record<WorkerLevel, number>> = { ...more };
  for (const [level, n] of Object.entries(lessonsOf(draft, me))) {
    const from = WORKER_LEVELS[WORKER_LEVELS.indexOf(level as WorkerLevel) - 1]!;
    away[from] = (away[from] ?? 0) + n;
  }
  away.peasant = Math.min(workers.peasant.total, (away.peasant ?? 0) + peasantsAsked(draft, me));
  const asked = (Object.entries(planOf(seen, draft, me)) as [RecipeId, number][]).reduce((sum, [id, n]) => sum + RECIPES[id].labor * n, 0);
  return { have: laborOf(workers, away), asked };
}
