// Производство и торговля: делает самый выгодный по нынешним ценам материал, покупает на него сырьё, продаёт готовое.
import type { Game, PowerId } from '@imp/rules';
import { MAX_BIDS, RECIPES, RECIPE_IDS, type Good, type RecipeId, type TradeGood } from '@imp/rules/content';
import type { Plan } from '@imp/rules/modules/industry';
import { holdsOf } from '@imp/rules/modules/navy';
import { recipeOpen } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { labor, nav, shelf, tec, trd } from './parts.ts';

const inputsOf = (recipe: RecipeId): [TradeGood, number][] => Object.entries(RECIPES[recipe].input) as [TradeGood, number][];

export interface Deals {
  readonly plan: Plan;
  readonly bids: Lots;
  readonly offers: Lots;
}

export function deals(game: Game, power: PowerId): Deals {
  const { prices } = trd(game);
  const holds = holdsOf(nav(game), power);
  const left: Record<Good, number> = { ...shelf(game, power) };
  const full = labor(game, power);

  const profit = (id: RecipeId): number => prices[RECIPES[id].output as TradeGood] - inputsOf(id).reduce((sum, [good, n]) => sum + n * prices[good], 0);
  // Сортировка устойчива: при равной выгоде раньше тот, кто раньше в таблице рецептов.
  const ranked = RECIPE_IDS.filter((id) => recipeOpen(tec(game), power, id) && profit(id) > 0).sort((a, b) => profit(b) - profit(a));

  // Из сырья на складе — сначала самое выгодное, остатком труда — следующее.
  const plan: Plan = {};
  let free = full;
  for (const id of ranked) {
    const count = Math.min(Math.floor(free / RECIPES[id].labor), ...inputsOf(id).map(([good, n]) => Math.floor(left[good] / n)));
    if (count <= 0) continue;
    plan[id] = count;
    free -= count * RECIPES[id].labor;
    for (const [good, n] of inputsOf(id)) left[good] -= count * n;
  }

  // На следующий ход — сырьё под самый выгодный материал на весь труд. Его может не достаться,
  // поэтому оставшиеся заявки (Т4) — под следующие по выгоде.
  const bids: Lots = {};
  for (const id of ranked) {
    const wanted = inputsOf(id)
      .map(([good, n]) => [good, Math.min(holds, n * Math.floor(full / RECIPES[id].labor) - left[good])] as const)
      .filter(([good, n]) => n > 0 && !(good in bids));
    if (Object.keys(bids).length + wanted.length <= MAX_BIDS) Object.assign(bids, Object.fromEntries(wanted));
  }

  const ready = RECIPE_IDS.map((id) => RECIPES[id].output as TradeGood).map((good) => [good, Math.min(left[good], holds)] as const);
  return { plan, bids, offers: Object.fromEntries(ready.filter(([, n]) => n > 0)) };
}
