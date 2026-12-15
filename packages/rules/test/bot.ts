// Бот этапа 4б: чистая функция «партия, держава → приказы». Видит только состояние партии.
// Делает самый выгодный по нынешним ценам материал, покупает на него сырьё, продаёт готовое.
import { MAX_BIDS, RECIPES, RECIPE_IDS, type Good, type RecipeId, type TradeGood } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import { laborOf, type Plan } from '../src/modules/industry/api.ts';
import { recipeOpen } from '../src/modules/technology/api.ts';
import type { Lots } from '../src/modules/trade/api.ts';
import type { Minor } from '../src/modules/trade/minors.ts';
import type { TransportState } from '../src/modules/transport/api.ts';
import { ind, shelf, tec, trd } from './helpers.ts';

/** Малые страны для начала (раздел 13 свода): весь список у одной страны. */
export const MINORS: readonly Minor[] = [
  { id: 'saxony', sells: { wool: 4, timber: 8, iron: 6, copper: 3, tin: 3 }, buys: { cloth: 3, lumber: 3, paper: 3, bronze: 2, castIron: 2 } },
];

/** Эта держава ткань не делает, а свою шерсть продаёт: иначе выбор у всех шестерых один и тот же и торговать между собой нечем. */
export const WOOL_SELLER: PowerId = 'sweden';

const inputsOf = (recipe: RecipeId): [TradeGood, number][] => Object.entries(RECIPES[recipe].input) as [TradeGood, number][];

export function bot(game: Game, power: PowerId): Order[] {
  const { workers } = ind(game);
  const { prices } = trd(game);
  const holds = (game.state.modules.transport as TransportState).holds[power]!;
  const left: Record<Good, number> = { ...shelf(game, power) };
  const full = laborOf(workers[power]!);

  const profit = (id: RecipeId): number => prices[RECIPES[id].output as TradeGood] - inputsOf(id).reduce((sum, [good, n]) => sum + n * prices[good], 0);
  // Сортировка устойчива: при равной выгоде раньше тот, кто раньше в таблице рецептов.
  const ranked = RECIPE_IDS
    .filter((id) => recipeOpen(tec(game), power, id) && !(power === WOOL_SELLER && 'wool' in RECIPES[id].input) && profit(id) > 0)
    .sort((a, b) => profit(b) - profit(a));

  // Из сырья на складе — сначала самое выгодное, остатком труда — следующее.
  const plan: Plan = {};
  let labor = full;
  for (const id of ranked) {
    const count = Math.min(Math.floor(labor / RECIPES[id].labor), ...inputsOf(id).map(([good, n]) => Math.floor(left[good] / n)));
    if (count === 0) continue;
    plan[id] = count;
    labor -= count * RECIPES[id].labor;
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

  const offers: Lots = {};
  const offer = (good: TradeGood): void => {
    const count = Math.min(left[good], holds);
    if (count > 0) offers[good] = count;
  };
  for (const id of RECIPE_IDS) offer(RECIPES[id].output as TradeGood);
  if (power === WOOL_SELLER) offer('wool');

  return [
    { power, order: 'produce', plan },
    { power, order: 'trade', bids, offers },
  ];
}
