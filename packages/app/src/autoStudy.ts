// Цель науки и «Авто»: план наук своей страны строит бот (`study`), с целью игрока впереди своих целей. DOM здесь нет.
import { byCountry, study } from '@imp/bots';
import type { PowerId } from '@imp/rules';
import { TECHS, type TechId } from '@imp/rules/content';
import { seenOf, type Draft } from './draft.ts';
import type { Party } from './party.ts';
import { science } from './researchOrders.ts';

export interface Study {
  /** Цель игрока; одна на партию. */
  readonly goal: TechId | null;
  /** «Авто»: план наук каждый ход строит бот. */
  readonly auto: boolean;
}

export const NO_STUDY: Study = { goal: null, auto: false };

/** Наука со всеми предшественниками, от первых к ней самой; `overseas` — с предшественниками из Нового Света. */
export const pathTo = (id: TechId, overseas = false): TechId[] => [...new Set([...TECHS[id].needs, ...(overseas ? TECHS[id].newWorldNeeds ?? [] : [])].flatMap((n) => pathTo(n, overseas)).concat(id))];

/** Сколько наук до цели ещё не изучено, сама цель — тоже. */
export const leftTo = (known: readonly TechId[], goal: TechId, overseas = false): number => pathTo(goal, overseas).filter((id) => !known.includes(id)).length;

/** План «Авто» на этот ход: черновик, в котором приказ науки — от бота, и сколько денег он вложит. */
export function autoPlan(party: Party): { draft: Draft; cost: number } {
  const { me, draft, study: { goal } } = party;
  const seen = seenOf(party);
  const { orders, cost } = study(seen, me, byCountry(seen.state.settings.powers)[me as PowerId]!, goal ?? undefined);
  return { draft: [...draft.filter((o) => !(o.power === me && o.order === 'research')), ...orders], cost };
}

/** Партия с новой целью и «Авто»; при «Авто» план наук в черновике — от бота. Изученная цель снимается. */
export function studied(party: Party, next: Study): Party {
  const known = science(seenOf(party), party.me).known;
  const goal = next.goal && !known.includes(next.goal) ? next.goal : null;
  const now = { ...party, study: { goal, auto: next.auto } };
  return next.auto ? { ...now, draft: autoPlan(now).draft } : now;
}
