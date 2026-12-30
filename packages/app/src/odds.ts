// Шанс боя (Ч17): удары гуляют, поэтому тот же бой сыгран много раз. DOM нет.
import type { GunKind } from '@imp/rules/content';
import { Rng, battle, diceOf, type BattleResult, type Field, type Fighter } from '@imp/rules/modules/army';

const TRIES = 200;

export interface Odds {
  /** Сколько боёв из ста выигрывает нападающий, 0–100. */
  readonly chance: number;
  readonly played: readonly BattleResult[];
}

/** Поток случая свой, а не партии: расчёт не подглядывает, что выпадет на самом деле, и не прыгает от касания к касанию. */
export function oddsOf(attackers: readonly Fighter[], defenders: readonly Fighter[], fort: number, guns: GunKind, tries = TRIES, field?: Field): Odds {
  const rng = new Rng(1);
  const played = Array.from({ length: tries }, () => battle(attackers, defenders, fort, guns, diceOf(rng).roll, field));
  return { chance: Math.round((100 * played.filter((b) => b.won).length) / tries), played };
}
