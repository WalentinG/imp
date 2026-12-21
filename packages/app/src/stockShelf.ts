// Склад «Хозяйства» целиком: все товары, которые тратит хозяйство, — сырьё и изделия, открытые и ещё нет. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { GOODS, RECIPES, RECIPE_IDS, type Good, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { shelfOf, spending } from './economyNeeds.ts';
import { USED } from './economyLimits.ts';
import { techThat } from './techText.ts';

export interface Ware {
  readonly good: Good;
  /** Остаток после приказов хода; меньше нуля — не хватает. */
  readonly n: number;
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

/** Все товары хозяйства по порядку `GOODS`: сперва сырьё, потом изделия. */
export function shelfWares(seen: Game, draft: Draft, me: PowerId): Ware[] {
  const [shelf, asked] = [shelfOf(seen, me), spending(seen, draft, me)];
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const wares = GOODS.filter((good) => USED.has(good)).map((good): Ware => {
    const n = shelf[good] - (asked[good] ?? 0);
    const shut = !n && !asked[good] && closedGood(science, me, good);
    return { good, n, raw: !MADE.has(good), shut, tech: shut ? opensGood(good) : null };
  });
  return [...wares.filter((w) => w.raw), ...wares.filter((w) => !w.raw)];
}
