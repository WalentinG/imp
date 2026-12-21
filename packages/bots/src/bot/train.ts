// Обучение рабочих (Ъ50): богатый тратит казну на труд, который не прибавляет едоков; роскошь — по одной на обученного.
import type { Game, Order, PowerId } from '@imp/rules';
import { LUXURIES, WORKERS, WORKER_LEVELS, type Bundle, type WorkerLevel } from '@imp/rules/content';
import type { Workers } from '@imp/rules/modules/industry';
import type { Lots } from '@imp/rules/modules/trade';
import { trainingOpen } from '@imp/rules/modules/technology';
import { HANDS, drafts } from './muster.ts';
import { ind, rich, shelf, tec } from './parts.ts';

/** Сперва выше: мастер из ремесленника даёт больше всех, а роскоши новой не просит. */
const ORDER: readonly WorkerLevel[] = ['master', 'journeyman', 'apprentice'];
const below = (level: WorkerLevel): WorkerLevel => WORKER_LEVELS[WORKER_LEVELS.indexOf(level) - 1]!;

/** Обученных у державы: каждому нужна роскошь (Е8). */
export const trainedOf = (workers: Readonly<Workers>): number => workers.apprentice.total + workers.journeyman.total + workers.master.total;

/** Роскоши на складе: годится любая (Е8). */
const luxuries = (game: Game, power: PowerId): number => LUXURIES.reduce((sum, good) => sum + shelf(game, power)[good], 0);

/**
 * Кого учить в этот ход. `game` — партия после найма и науки этого хода: крестьяне, ушедшие в полк и на корабль, уже вычтены.
 * `cost` — что уйдёт со склада; `game` в ответе — с учениками, которые в этот ход не работают (Л8): им бот не планирует труда.
 */
export function train(game: Game, power: PowerId): { orders: Order[]; cost: Bundle; game: Game } {
  const workers = ind(game).workers[power]!;
  if (!rich(game, power)) return { orders: [], cost: {}, game };
  const left = { ...shelf(game, power) };
  const plan: Partial<Record<WorkerLevel, number>> = {};
  for (const level of ORDER) {
    const { paper, money } = WORKERS[level].cost as { paper: number; money: number };
    if (!trainingOpen(tec(game), power, level) || left.paper < paper || left.money < money) continue;
    // Новый подмастерье ест роскошь, остальные её уже едят; крестьяне нужны полкам.
    if (level === 'apprentice' && (workers.peasant.total <= HANDS || luxuries(game, power) < trainedOf(workers) + 1)) continue;
    // Ъ51: кого ждут полки, того не учат: еда держит едоков, и лишний труд богатому не нужен, а полк нужен.
    if (level === 'apprentice' && drafts(game, power)) continue;
    if (workers[below(level)].total < 1) continue;
    plan[level] = 1;
    left.paper -= paper;
    left.money -= money;
  }
  if (!Object.keys(plan).length) return { orders: [], cost: {}, game };
  const away = structuredClone(workers) as Workers;
  for (const level of Object.keys(plan) as WorkerLevel[]) away[below(level)].sick = Math.max(away[below(level)].sick, plan[level]!);
  const taught = { ...game, state: { ...game.state, modules: { ...game.state.modules, industry: { ...ind(game), workers: { ...ind(game).workers, [power]: away } } } } };
  const own = shelf(game, power);
  return { orders: [{ power, order: 'train', plan }], cost: { paper: own.paper - left.paper, money: own.money - left.money }, game: taught };
}

/**
 * Сколько держать на обучение: роскошь на всех обученных на этот ход и на следующий — сделанная сейчас годится только со следующего (Е9), —
 * и на нового ученика, пока они есть или их можно учить; богатому — бумагу на высший открытый уровень.
 */
export function trainGoal(game: Game, power: PowerId): Lots {
  const workers = ind(game).workers[power]!;
  const opened = ORDER.filter((level) => trainingOpen(tec(game), power, level));
  if (!opened.length && !trainedOf(workers)) return {};
  const paper = rich(game, power) && opened.length ? (WORKERS[opened[0]!].cost as { paper: number }).paper : 0;
  return { sugar: 2 * trainedOf(workers) + (opened.length ? 1 : 0), ...(paper ? { paper } : {}) };
}
