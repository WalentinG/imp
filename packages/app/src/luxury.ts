// Роскошь обученным (Е8–Е10): сколько нужно и сколько есть в этот ход — склад и перевозка, как у движка в `delivery`; сделанная в этот же ход не годится (Е9). DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { WORKERS, WORKER_LEVELS, type Good, type WorkerLevel } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { industry } from './economyOrders.ts';
import { arriving, haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';

export interface Luxury {
  readonly level: WorkerLevel;
  readonly good: Good;
  /** Обученных этого уровня — каждому 1 роскошь за ход. */
  readonly need: number;
  readonly have: number;
}

/** `short` — скольким не хватит никакой: любая роскошь годится любому обученному (Е9). */
export function luxuryOf(seen: Game, draft: Draft, me: PowerId): { readonly rows: readonly Luxury[]; readonly short: number } {
  const workers = industry(seen).workers[me]!;
  const shelf = shelfOf(seen, me);
  const haul = haulOf(seen, me, haulPlan(seen, draft, me));
  const rows = WORKER_LEVELS.flatMap((level) => {
    const good = WORKERS[level].luxury;
    return good ? [{ level, good, need: workers[level].total, have: shelf[good] + arriving(haul, good) }] : [];
  });
  return { rows, short: Math.max(0, rows.reduce((n, r) => n + r.need - r.have, 0)) };
}
