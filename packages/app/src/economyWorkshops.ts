// «Хозяйство», «Мастерские»: строка на каждый рецепт — сырьё, товар, имя, ползунок, число. Закрытый наукой стоит на своём месте оттиском: видно, что из чего и какая наука нужна.
import { RECIPES, RECIPE_IDS, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { button, el } from './dom.ts';
import { reach, withMade } from './economyLimits.ts';
import { planOf } from './economyOrders.ts';
import { figure, science, titled, type Scene } from './economyParts.ts';
import { stepper } from './stepper.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

/** Что строки помнят между перерисовками: у какой вместо ползунка открыты «−» и «+». */
export interface Opened { row: RecipeId | null }

export function workshops(scene: Scene, opened: Opened, again: () => void): HTMLElement {
  const { seen, me, draft } = scene;
  const plan = planOf(seen, draft, me);
  const open = (id: RecipeId): boolean => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) || !!plan[id];

  function row(id: RecipeId, ...control: HTMLElement[]): HTMLElement {
    const { input, output } = RECIPES[id];
    const from = Object.entries(input);
    const said = from.map(([good, need]) => `${word('good', good)}: ${need}`).join(', ');
    return el('div', { className: open(id) ? 'made' : 'made shut' },
      el('span', { className: 'in', role: 'img', title: said, ariaLabel: said }, ...from.flatMap(([good, need]) => Array.from({ length: need }, () => figure('goods', good)))),
      el('span', { className: 'arrow', ariaHidden: 'true' }),
      el('span', { className: 'out', ariaHidden: 'true' }, figure('goods', output)),
      el('h3', { textContent: titled(word('recipe', id)) }),
      ...control);
  }

  function working(id: RecipeId): HTMLElement {
    const name = word('recipe', id);
    const n = plan[id] ?? 0;
    const { top, can } = reach(seen, draft, me, id);
    const max = Math.max(top, n);
    const put = (to: number): void => scene.set(withMade(seen, draft, me, id, to));
    const exact = button(String(n), () => ((opened.row = opened.row === id ? null : id), again()), 'num');
    exact.ariaLabel = `${name}: ${n}, поставить точно`;

    function slider(): HTMLElement {
      const bar = el('input', { className: 'slide', type: 'range', min: '0', max: String(max), value: String(n), ariaLabel: name, disabled: !max });
      const fillTo = (to: number): void => bar.style.setProperty('--f', `${max ? (to * 100) / max : 0}%`);
      fillTo(n);
      bar.oninput = () => {
        // Движок даёт двигать до `can`; план больше склада можно только убавить.
        const to = Math.min(Number(bar.value), Math.max(can, 0));
        bar.value = String(to);
        fillTo(to);
        exact.textContent = String(to);
        scene.preview(withMade(seen, draft, me, id, to));
      };
      bar.onchange = () => put(Number(bar.value));
      return bar;
    }

    return row(id, ...(opened.row === id ? [stepper(n, (to) => to <= can, put, { name, shown: exact })] : [slider(), exact]));
  }

  return el('div', { className: 'list' }, ...RECIPE_IDS.map((id) => (open(id) ? working(id) : row(id, science(techThat((t) => t.recipe === id))))));
}
