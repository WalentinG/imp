// «Хозяйство», «Мастерские»: строка на каждый рецепт — сырьё, товар, имя, шкала делений с «−» и «+» (`madeBar.ts`), число. Закрытый наукой стоит на своём месте оттиском: видно, что из чего и какая наука нужна.
import { RECIPES, RECIPE_IDS, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { reach, withMade } from './economyLimits.ts';
import { planOf } from './economyOrders.ts';
import { figure, science, titled, type Scene } from './economyParts.ts';
import { madeBar } from './madeBar.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function workshops(scene: Scene): HTMLElement {
  const { seen, me, draft } = scene;
  const plan = planOf(seen, draft, me);
  const open = (id: RecipeId): boolean => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) || !!plan[id];

  function row(id: RecipeId, ...control: HTMLElement[]): HTMLElement {
    const { input, output } = RECIPES[id];
    const from = Object.entries(input);
    const said = from.map(([good, need]) => `${word('good', good)}: ${need}`).join(', ');
    const node = el('div', { className: open(id) ? 'made' : 'made shut' },
      el('span', { className: 'in', role: 'img', title: said, ariaLabel: said }, ...from.flatMap(([good, need]) => Array.from({ length: need }, () => figure('goods', good)))),
      el('span', { className: 'arrow', ariaHidden: 'true' }),
      el('span', { className: 'out', ariaHidden: 'true' }, figure('goods', output)),
      el('h3', { textContent: titled(word('recipe', id)) }),
      ...control);
    node.dataset.good = output; // сюда ведёт значок изделия из карточки клетки
    return node;
  }

  function working(id: RecipeId): HTMLElement {
    const name = word('recipe', id);
    const n = plan[id] ?? 0;
    const { top, can, by } = reach(seen, draft, me, id);
    const shown = el('b', { className: 'num', textContent: String(n) });
    const gauge = madeBar({
      name, n, can, top,
      why: by === 'labor' ? 'Дальше не хватает труда: примите или обучите рабочих' : 'Дальше сырьё уже занято другими мастерскими и приказами',
      preview: (to) => ((shown.textContent = String(to)), scene.preview(withMade(seen, draft, me, id, to))),
      put: (to) => scene.set(withMade(seen, draft, me, id, to)),
    });
    return row(id, gauge, shown);
  }

  return el('div', { className: 'list' }, ...RECIPE_IDS.map((id) => (open(id) ? working(id) : row(id, science(techThat((t) => t.recipe === id))))));
}
