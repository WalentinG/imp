// Ь16, Ь24, Ь27: номер партии, при котором руды хватает каждому и разброс такой, как нужно.
import { createGame, type GameOptions } from '@imp/rules';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { boardOf, gridOf, realmsOf, type Draft } from './draft.ts';
import { Refusal, type CellId } from './field.ts';
import { priceStart, type Report } from './price.ts';

const SEEDS = 400;
/** Ь24: разброс по настоящей руде не больше этого. */
export const FAIR = 0.1;
/** Границы разброса, обе входят. */
export type Range = readonly [low: number, high: number];
/** Ь16: это есть в своей земле у каждой державы. */
const MUST = ['iron', 'coal'] as const;

/** Что под землёй в партии с таким номером: раскладывают сами правила (К6). */
const depositsOf = (grid: ReturnType<typeof gridOf>, options: GameOptions, seed: number): CiviliansState['deposits'] =>
  (createGame(grid, options, seed).state.modules[CIVILIANS] as CiviliansState).deposits;

/** Первый подходящий номер партии и цена старта по настоящей руде. */
export function chooseSeed(draft: Draft, options: GameOptions, [low, high]: Range): { seed: number; report: Report } {
  const [grid, board, realms] = [gridOf(draft), boardOf(draft), realmsOf(draft)];
  const powers = draft.nations.filter((n) => n.power);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const deposits = depositsOf(grid, options, seed);
    if (!powers.every(({ cells }) => MUST.every((ore) => [...cells].some((id) => deposits[id] === ore)))) continue;
    const report = priceStart(board, realms, (id: CellId) => id in deposits, draft.voyages);
    if (report.spread >= low && report.spread <= high) return { seed, report };
  }
  throw new Refusal(`за ${SEEDS} номеров партии подходящей руды не нашлось`);
}
