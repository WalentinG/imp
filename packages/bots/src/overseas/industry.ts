// Что делать и какое сырьё купить: сперва материалы, которых не хватает самому, потом самое выгодное на продажу.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, type Good, type RecipeId, type TradeGood } from '@imp/rules/content';
import type { Plan } from '@imp/rules/modules/industry';
import { recipeOpen } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { labor, shelf, tec, trd } from '../first/parts.ts';

const inputsOf = (id: RecipeId): [TradeGood, number][] => Object.entries(RECIPES[id].input) as [TradeGood, number][];

export interface Output {
  readonly plan: Plan;
  /** Сырьё на следующий ход, от нужного к прочему. */
  readonly bids: [Good, number][];
  /** Готовое, которого больше, чем нужно самому. */
  readonly offers: Lots;
}

/** Столько непроданного товара на складе — делать его на продажу незачем. */
const UNSOLD = 6;

/** `keep` — сколько чего держать на складе; первое важнее. */
export function industry(game: Game, power: PowerId, keep: Lots): Output {
  const { prices } = trd(game);
  const own = shelf(game, power);
  const left: Record<Good, number> = { ...own };
  const full = labor(game, power);
  const profit = (id: RecipeId): number => prices[RECIPES[id].output as TradeGood] - inputsOf(id).reduce((sum, [good, n]) => sum + n * prices[good], 0);
  const open = RECIPE_IDS.filter((id) => recipeOpen(tec(game), power, id));
  const lacks = (Object.entries(keep) as [Good, number][]).map(([good, n]) => [good, n - own[good]] as const).filter(([, n]) => n > 0);
  const ranked = open.filter((id) => profit(id) > 0 && own[RECIPES[id].output] - (keep[RECIPES[id].output as TradeGood] ?? 0) < UNSOLD).sort((a, b) => profit(b) - profit(a));
  /** Рецепты по очереди: на недостающее — сколько не хватает, на продажу — сколько выйдет. */
  const queue = [...lacks.flatMap(([good, n]) => open.filter((id) => RECIPES[id].output === good).map((id) => ({ id, most: n }))), ...ranked.map((id) => ({ id, most: Infinity }))];

  const plan: Plan = {};
  let free = full;
  for (const { id, most } of queue) {
    const count = Math.min(most - (plan[id] ?? 0), Math.floor(free / RECIPES[id].labor), ...inputsOf(id).map(([good, n]) => Math.floor(left[good] / n)));
    if (count <= 0) continue;
    plan[id] = (plan[id] ?? 0) + count;
    free -= count * RECIPES[id].labor;
    for (const [good, n] of inputsOf(id)) left[good] -= count * n;
  }

  // На следующий ход нужное — на недостающее целиком, продажное — на весь труд: чего-то на торгах может не достаться.
  const raw = new Map<Good, number>();
  for (const { id, most } of queue)
    for (const [good, n] of inputsOf(id)) {
      const count = n * Math.min(most - (plan[id] ?? 0), Math.floor(full / RECIPES[id].labor)) - left[good];
      if (count > (raw.get(good) ?? 0)) raw.set(good, count);
    }
  const made = [...new Set(RECIPE_IDS.map((id) => RECIPES[id].output))];
  const offers = Object.fromEntries(made.map((good) => [good, left[good] - (keep[good as TradeGood] ?? 0)] as const).filter(([, n]) => n > 0));
  return { plan, bids: [...raw], offers };
}
