// Производство и торговля: делает самый выгодный по нынешним ценам материал, покупает на него сырьё, продаёт готовое.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, type Good, type RecipeId, type TradeGood } from '@imp/rules/content';
import type { Plan } from '@imp/rules/modules/industry';
import { holdsOf } from '@imp/rules/modules/navy';
import { bidLimit, recipeOpen } from '@imp/rules/modules/technology';
import type { Lots } from '@imp/rules/modules/trade';
import { labor, nav, shelf, tec, trd } from './parts.ts';

/** Ъ112: готового на складе больше этого — значит, его не берут: ради выгоды такое не делают. */
const GLUT = 12;
/** Ъ112: чугун и доски — до такого запаса раньше всякой выгоды: они нужны каждой стройке. Остаток труда — в ткань и бронзу из своего сырья. */
const BUILDING: readonly RecipeId[] = ['castIron', 'lumber'];
const SPARE: readonly RecipeId[] = ['clothWool', 'bronze'];
const STOCK = 16;

const inputsOf = (recipe: RecipeId): [TradeGood, number][] => Object.entries(RECIPES[recipe].input) as [TradeGood, number][];

export interface Deals {
  readonly plan: Plan;
  /** Сырьё под нужное самому. */
  readonly bids: Lots;
  /** Сырьё под самое выгодное: его бот берёт только долей казны (Ъ51). */
  readonly profit: Lots;
  readonly offers: Lots;
}

/** `wants` — чего из готового не хватает самой державе: это бот делает раньше, чем самое выгодное. `trading` — покупать ли сырьё и под выгодное; `holds` — сколько трюмов у торгов. */
export function deals(game: Game, power: PowerId, wants: Lots, trading = true, holds = holdsOf(nav(game), power)): Deals {
  const { prices } = trd(game);
  const left: Record<Good, number> = { ...shelf(game, power) };
  const full = labor(game, power);

  const profit = (id: RecipeId): number => prices[RECIPES[id].output as TradeGood] - inputsOf(id).reduce((sum, [good, n]) => sum + n * prices[good], 0);
  // Сортировка устойчива: при равной выгоде раньше тот, кто раньше в таблице рецептов.
  const open = RECIPE_IDS.filter((id) => recipeOpen(tec(game), power, id));
  const ranked = open.filter((id) => profit(id) > 0).sort((a, b) => profit(b) - profit(a));
  const lack = (id: RecipeId): number => wants[RECIPES[id].output as TradeGood] ?? 0;
  const own = Object.keys(wants).flatMap((good) => open.filter((id) => RECIPES[id].output === good && lack(id) > 0));

  // Из сырья на складе — сначала нужное самому, потом самое выгодное, остатком труда — следующее.
  const plan: Plan = {};
  let free = full;
  const make = (id: RecipeId, most: number): void => {
    const count = Math.min(most, Math.floor(free / RECIPES[id].labor), ...inputsOf(id).map(([good, n]) => Math.floor(left[good] / n)));
    if (count <= 0) return;
    plan[id] = (plan[id] ?? 0) + count;
    free -= count * RECIPES[id].labor;
    for (const [good, n] of inputsOf(id)) left[good] -= count * n;
  };
  for (const id of own) make(id, lack(id));
  // Ъ112: чугун и доски стройкам нужны поровну — по одному, пока не наберётся запас.
  const stored = (id: RecipeId): number => shelf(game, power)[RECIPES[id].output] + (plan[id] ?? 0);
  for (let round = 0; round < STOCK; round++) for (const id of BUILDING) if (stored(id) < STOCK) make(id, 1);
  for (const id of ranked) make(id, GLUT - left[RECIPES[id].output]);
  for (const id of SPARE) if (open.includes(id)) make(id, STOCK - stored(id));

  // На следующий ход — сырьё на весь труд: сперва под нужное самому, потом под самое выгодное. Его может не достаться,
  // поэтому оставшиеся заявки (Т4) — под следующие по выгоде. Сырьё одного рецепта делит трюмы поровну: иначе первое займёт все (Ъ50).
  // Труд следующего хода один на все рецепты: сырьё, на которое его не хватит, лежало бы без дела (Ъ51).
  const bids: Lots = {};
  const gain: Lots = {};
  let work = full;
  const building = BUILDING.filter((id) => !own.includes(id)).map((id) => [id, STOCK - stored(id), bids] as const);
  for (const [id, most, into] of [...own.map((id) => [id, lack(id), bids] as const), ...building, ...(trading ? ranked : []).map((id) => [id, Infinity, gain] as const)]) {
    const count = Math.min(most, Math.floor(Math.min(work, holds) / RECIPES[id].labor));
    const wanted = inputsOf(id)
      .map(([good, n]) => [good, Math.min(holds, n * count - left[good])] as const)
      .filter(([good, n]) => n > 0 && !(good in bids) && !(good in gain));
    if (count <= 0 || Object.keys(bids).length + Object.keys(gain).length + wanted.length > bidLimit(tec(game), power)) continue;
    Object.assign(into, Object.fromEntries(wanted));
    work -= count * RECIPES[id].labor;
  }

  const ready = RECIPE_IDS.map((id) => RECIPES[id].output as TradeGood).map((good) => [good, Math.min(left[good], holds)] as const);
  return { plan, bids, profit: gain, offers: Object.fromEntries(ready.filter(([, n]) => n > 0)) };
}
