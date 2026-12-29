// Склад «Хозяйства»: еда и все товары, которые тратит хозяйство, — сырьё и изделия, открытые и ещё нет, — и ряд для синего полотна раздела. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, GOODS, LUXURIES, RECIPES, RECIPE_IDS, type Good, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { shelfOf, spending } from './economyNeeds.ts';
import { USED } from './economyLimits.ts';
import { techThat } from './techText.ts';

export interface Ware {
  readonly good: Good;
  /** Остаток после приказов хода; меньше нуля — не хватает. */
  readonly n: number;
  /** Сколько на складе до приказов. */
  readonly was: number;
  /** Сырьё — его не делают мастерские; остальное — изделия. */
  readonly raw: boolean;
  /** Закрыт наукой: ни одна открытая мастерская его не делает и не тратит, на складе пусто. */
  readonly shut: boolean;
  /** Какая наука откроет закрытый. */
  readonly tech: string | null;
}

const MADE: ReadonlySet<string> = new Set(Object.values(RECIPES).map((r) => r.output));
/** Мастерские, где товар — сырьё или изделие. */
const recipesOf = (good: Good): RecipeId[] => RECIPE_IDS.filter((id) => RECIPES[id].output === good || good in RECIPES[id].input);

/** Закрыт ли товар наукой: его делают или тратят мастерские, и ни одна не открыта. Одно правило для «Хозяйства» и «Рынка». */
export const closedGood = (science: TechnologyState, me: PowerId, good: string): boolean => {
  const recipes = recipesOf(good as Good);
  return recipes.length > 0 && !recipes.some((id) => recipeOpen(science, me, id));
};

/** Какая наука откроет товар: первая, что открывает мастерскую с ним. */
export const opensGood = (good: string): string | null => techThat((t) => recipesOf(good as Good).includes(t.recipe as RecipeId));

const EATEN: ReadonlySet<string> = new Set(FOODS);
export const isFood = (good: Good): boolean => EATEN.has(good);

/** Все товары хозяйства по порядку `GOODS`: сперва еда, за ней сырьё, потом изделия. */
export function shelfWares(seen: Game, draft: Draft, me: PowerId): Ware[] {
  const [shelf, asked] = [shelfOf(seen, me), spending(seen, draft, me)];
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const wares = [...FOODS, ...GOODS.filter((good) => USED.has(good) && !isFood(good))].map((good): Ware => {
    const n = shelf[good] - (asked[good] ?? 0);
    const shut = !n && !asked[good] && closedGood(science, me, good);
    return { good, n, was: shelf[good], raw: !MADE.has(good), shut, tech: shut ? opensGood(good) : null };
  });
  return [...wares.filter((w) => w.raw), ...wares.filter((w) => !w.raw)];
}

/** Что на полотне: на «Заводе» еда, сырьё и изделия рецептов, в «Рабочих» то, чем рабочих кормят и платят за найм и учёбу, в прочем найме то, чем платят за людей и корабли. */
export type ShelfName = 'raw' | 'made' | 'staff';
const RAW: readonly Good[] = GOODS.filter((good) => Object.values(RECIPES).some((r) => good in r.input));
const PAY: readonly Good[] = ['cloth', 'lumber', 'castIron', 'bronze', 'steel', 'horses', 'paper', 'money'];
const STAFF: readonly Good[] = [...FOODS, ...LUXURIES, 'cloth', 'paper', 'money'];

/** Ряд полотна. `price` — цена выбранного: чего нет в обычном ряду (уголь пароходов), встаёт на место лошадей, а нужны и они — в конец. */
export function clothRow(seen: Game, draft: Draft, me: PowerId, name: ShelfName, price: Readonly<Record<string, number>> = {}): Ware[] {
  const wares = shelfWares(seen, draft, me);
  if (name === 'raw') return wares.filter((w) => !w.raw || isFood(w.good) || RAW.includes(w.good));
  const extra = name === 'staff' ? [] : GOODS.filter((good) => price[good] && !PAY.includes(good));
  const row = name === 'staff' ? STAFF : extra.length && !price.horses ? PAY.flatMap((good) => (good === 'horses' ? extra : [good])) : [...PAY, ...extra];
  const was = shelfOf(seen, me).money;
  const money: Ware = { good: 'money', n: was - (spending(seen, draft, me).money ?? 0), was, raw: false, shut: false, tech: null };
  return row.map((good) => wares.find((w) => w.good === good) ?? money);
}
