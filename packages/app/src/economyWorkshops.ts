// «Завод»: строка на каждый рецепт — сырьё (чего не хватает на штуку — зачёркнуто), товар, имя, для чего он, шкала делений (`madeBar.ts`), сколько есть и сколько можно, рядом вместе «−», число, «+». Закрытый наукой стоит в тех же колонках оттиском, имя науки — под его именем. Вид — plant.css.
import { RECIPES, RECIPE_IDS, type Good, type RecipeId } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import { leftOf, missing, reach, withMade } from './economyLimits.ts';
import { planOf } from './economyOrders.ts';
import { figure, science, titled, type Scene } from './economyParts.ts';
import { madeBar } from './madeBar.ts';
import { USE } from './plantUse.ts';
import { named } from './shellParts.ts';
import { techThat } from './techText.ts';
import { word } from './words.ts';

export function workshops(scene: Scene): HTMLElement {
  const { seen, me, draft } = scene;
  const plan = planOf(seen, draft, me);
  const open = (id: RecipeId): boolean => recipeOpen(seen.state.modules[TECHNOLOGY] as TechnologyState, me, id) || !!plan[id];

  function row(id: RecipeId, ...rest: (HTMLElement | null)[]): HTMLElement {
    const { input, output } = RECIPES[id];
    const from = Object.entries(input);
    const lack = open(id) ? missing(seen, draft, me, id) as Partial<Record<string, number>> : {};
    // Не хватает двух из двух — зачёркнуты обе, одной — одна.
    const raw = (good: string, need: number, i: number): HTMLElement => (i < need - (lack[good] ?? 0) ? figure('goods', good) : el('span', { className: 'mk-lack' }, figure('goods', good)));
    const node = el('div', { className: open(id) ? 'mk' : 'mk shut' },
      named(el('span', { className: 'mk-in', role: 'img' }, ...from.flatMap(([good, need]) => Array.from({ length: need }, (_, i) => raw(good, need, i)))), `На одну штуку — ${from.map(([good, need]) => `${word('good', good)}: ${need}${lack[good] ? `, не хватает ${lack[good]}` : ''}`).join('; ')}`),
      el('i', { className: 'mk-to', ariaHidden: 'true', textContent: '›' }),
      el('span', { className: 'mk-out', ariaHidden: 'true' }, figure('goods', output)),
      ...rest);
    node.dataset.good = output; // сюда ведёт значок изделия из карточки клетки
    return node;
  }
  const about = (id: RecipeId, ...more: HTMLElement[]): HTMLElement =>
    el('div', { className: 'mk-about' }, el('h3', { textContent: titled(word('recipe', id)) }), el('small', { className: 'mk-use', textContent: USE[RECIPES[id].output] ?? '' }), ...more);

  function working(id: RecipeId): HTMLElement {
    const name = titled(word('recipe', id));
    const n = plan[id] ?? 0;
    const { top, can, by } = reach(seen, draft, me, id);
    const shown = el('b', { className: 'mk-n', textContent: String(n) });
    const { track, minus, plus } = madeBar({
      name, n, can, top,
      why: by === 'labor' ? 'Дальше не хватает труда' : 'Дальше сырьё занято другими приказами',
      preview: (to) => ((shown.textContent = String(to)), scene.preview(withMade(seen, draft, me, id, to))),
      put: (to) => scene.set(withMade(seen, draft, me, id, to)),
    });
    const have = Math.max(0, leftOf(seen, draft, me, RECIPES[id].output as Good));
    return row(id, about(id, track, el('small', { className: 'mk-have' }, can > n ? `есть ${have} · можно ${can}` : `есть ${have}`)), el('span', { className: 'mk-put' }, minus, shown, plus));
  }

  return el('div', { className: 'mk-list' }, ...RECIPE_IDS.map((id) => (open(id) ? working(id) : row(id, about(id, science(techThat((t) => t.recipe === id)))))));
}
