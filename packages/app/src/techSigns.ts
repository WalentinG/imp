// Что наука даёт товарам — значками: уровень точками, как в карточке клетки (сам товар уже на картинке науки), и рецепт «сырьё → изделие».
import { RECIPES, TECHS, TERRAIN, type TechId } from '@imp/rules/content';
import { el } from './dom.ts';
import { pips, recipeSigns } from './yieldRow.ts';
import { word } from './words.ts';

/** Сколько уровней у клетки с этим товаром; руда — как горы. */
const maxOf = (good: string): number => Object.values(TERRAIN).find((t) => t.resource === good)?.maxLevel || 4;

/** Нечего рисовать — `null`. */
export function techSigns(id: TechId): HTMLElement | null {
  const t = TECHS[id];
  const levels = Object.entries(t.levels).map(([good, level]) => el('span', { className: 'gv', title: `${word('good', good)}: клетки до уровня ${level} из ${maxOf(good)}` }, pips(level, maxOf(good))));
  const recipe = t.recipe ? RECIPES[t.recipe] : null;
  if (!levels.length && !recipe) return null;
  return el('div', { className: 'gives techgives' }, ...levels, recipe && recipeSigns(Object.keys(recipe.input), recipe.output));
}
