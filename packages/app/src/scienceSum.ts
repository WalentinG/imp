// Числа науки: кто из держав её уже знает, насколько дешевле она из-за них, помощь, шанс и самое долгое число ходов проекта (У8, У9, У12). DOM нет; сверено с движком в science.test.ts.
import type { Game, PowerId } from '@imp/rules';
import { FOREIGN_KNOWLEDGE, MAX_PAYMENT, TECHS, type TechId } from '@imp/rules/content';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';

/** Державы в игре, кроме своей, которые науку уже знают; павшая держава не помогает. Чужие науки движок от игрока не прячет (`seenBy`). */
export function knowersOf(seen: Game, me: PowerId): (id: TechId) => PowerId[] {
  const { settings, modules } = seen.state;
  const all = modules[TECHNOLOGY] as TechnologyState;
  const rivals = playing(seen.board, settings, modules[POLITICS] as PoliticsState).filter((p) => p !== me);
  return (id) => rivals.filter((p) => all[p]!.known.includes(id));
}

export interface Project {
  /** Накоплено до хода и сколько нужно, чтобы открыть наверняка: две цены. */
  readonly was: number;
  readonly of: number;
  /** Чужие знания за ход и весь вклад хода: с ними и с прибавкой к деньгам. */
  readonly help: number;
  readonly gain: number;
  /** Шанс открыть в этот ход, проценты. */
  readonly chance: number;
  /** Самое долгое — столько ходов при том же вкладе; `null` — проект стоит. */
  readonly turns: number | null;
}

const helpOf = (id: TechId, knowers: number): number => (knowers * TECHS[id].price * FOREIGN_KNOWLEDGE) / 100;
const withBoost = (money: number, known: readonly TechId[]): number => Math.floor((money * known.reduce((sum, own) => sum + TECHS[own].boost, 100)) / 100);

/** Проект при вкладе `money` долларов за ход; `knowers` — сколько держав науку знают, `known` — свои науки. */
export function projectOf(id: TechId, money: number, saved: number, known: readonly TechId[], knowers: number): Project {
  const of = 2 * TECHS[id].price;
  const help = helpOf(id, knowers);
  const gain = withBoost(money, known) + help;
  return { was: saved, of, help, gain, chance: gain ? Math.max(1, Math.min(100, Math.round((gain * 100) / (of - saved)))) : 0, turns: gain ? Math.ceil((of - saved) / gain) : null };
}

/** На сколько процентов наука дешевле: доля чужой помощи в приходе проекта при наибольшем вкладе. */
export function cheaperBy(id: TechId, known: readonly TechId[], knowers: number): number {
  const help = helpOf(id, knowers);
  return Math.round((help * 100) / (help + withBoost((TECHS[id].price * MAX_PAYMENT) / 100, known)));
}
