// «Хозяйство», раздел «Мастерские»: план производства. Закрытая наукой стоит пустым участком.
import { RECIPES, RECIPE_IDS } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { card, counter, locked, picture, recipe, type Scene } from './economyCards.ts';
import { planOf } from './economyOrders.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function workshops(scene: Scene): HTMLElement[] {
  const { seen, me, draft } = scene;
  const plan = planOf(seen, draft, me);
  return RECIPE_IDS.map((id) => {
    const { input, output } = RECIPES[id];
    const open = recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) || !!plan[id];
    return card(picture('workshops', open ? id : 'plot'), word('recipe', id), recipe({ ...input }, output), ...(open ? counter(scene, { order: 'produce', of: id }) : [locked(techThat((t) => t.recipe === id))]));
  });
}
