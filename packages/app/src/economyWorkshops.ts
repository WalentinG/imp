// «Хозяйство», «Мастерские»: строка на рецепт — сырьё, товар, ползунок, число; под ними то, что откроет наука.
import { RECIPES, RECIPE_IDS, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { button, el, fill } from './dom.ts';
import { reach, withMade } from './economyLimits.ts';
import { planOf } from './economyOrders.ts';
import { science, titled, type Scene } from './economyParts.ts';
import { icon } from './icons.ts';
import { stepper } from './stepper.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

/** Что строки помнят между перерисовками: у какой вместо ползунка открыты «−» и «+». */
export interface Opened { row: RecipeId | null }

export function workshops(scene: Scene, opened: Opened, again: () => void): HTMLElement[] {
  const { seen, me, draft } = scene;
  const plan = planOf(seen, draft, me);
  const open = (id: RecipeId): boolean => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) || !!plan[id];

  function row(id: RecipeId): HTMLElement {
    const { input, output } = RECIPES[id];
    const name = word('recipe', id);
    const n = plan[id] ?? 0;
    const { top, can } = reach(seen, draft, me, id);
    const max = Math.max(top, n);
    const put = (to: number): void => scene.set(withMade(seen, draft, me, id, to));
    const exact = button(String(n), () => ((opened.row = opened.row === id ? null : id), again()), 'num');
    exact.title = exact.ariaLabel = `${name}: ${n}, поставить точно`;

    function slider(): HTMLElement {
      const bar = el('input', { className: 'slide', type: 'range', min: '0', max: String(max), value: String(n), title: name, ariaLabel: name, disabled: !max });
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

    const exactly = opened.row === id;
    return el('div', { className: 'made' },
      el('span', { className: 'in', role: 'img', title: Object.entries(input).map(([good, need]) => `${word('good', good)}: ${need}`).join(', '), ariaLabel: Object.entries(input).map(([good, need]) => `${word('good', good)}: ${need}`).join(', ') },
        ...Object.entries(input).flatMap(([good, need]) => Array.from({ length: need }, () => icon(good)))),
      el('span', { className: 'arrow', ariaHidden: 'true' }),
      el('span', { className: 'out', role: 'img', title: name, ariaLabel: name }, icon(output)),
      ...(exactly ? [stepper(n, (to) => to <= can, put, { name, shown: exact })] : [slider(), exact]));
  }

  return RECIPE_IDS.filter(open).map(row);
}

/** Бледные товары, которых пока не умеют делать; нажатие называет науку. */
export function closedRecipes({ seen, me, draft }: Scene): HTMLElement | null {
  const plan = planOf(seen, draft, me);
  const closed = RECIPE_IDS.filter((id) => !recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) && !plan[id]);
  if (!closed.length) return null;
  const note = el('span', { className: 'tech', textContent: 'откроет наука', ariaLive: 'polite' });
  return el('div', { className: 'closed' }, ...closed.map((id) => {
    const tech = techThat((t) => t.recipe === id);
    const b = button('', () => fill(note, ...science(tech).childNodes));
    b.title = b.ariaLabel = `${titled(word('recipe', id))}: откроет наука «${tech}»`;
    // Ткань из хлопка и из шерсти — одна иконка: новое здесь — хлопок.
    b.append(icon(id === 'clothCotton' ? 'cotton' : RECIPES[id].output)!);
    return b;
  }), note);
}
