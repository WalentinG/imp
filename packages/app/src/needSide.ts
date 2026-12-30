// «Нужно в ход» — одно и то же на «Хозяйстве» и «Перевозке», как в оригинале: сколько еды и роскоши съедят за ход, только значки и числа. Не хватает — число красное; склад и привоз — в «горячем тексте», касание открывает «Роспись довольствия». Вид — food.css.
import type { Game, PowerId } from '@imp/rules';
import { FOODS } from '@imp/rules/content';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { EATERS, foodBudget, landFed } from './foodBudget.ts';
import { luxuryOf } from './luxury.ts';
import { named } from './shellParts.ts';
import { word } from './words.ts';

export function needSide(seen: Game, draft: Draft, me: PowerId, open: () => void): HTMLElement {
  const { rows, mouths, hungry, coming } = foodBudget(seen, draft, me);
  const sum = (of: Readonly<Record<(typeof EATERS)[number], number>>): number => EATERS.reduce((n, who) => n + of[who], 0);
  const stock = rows.reduce((n, r) => n + r.stock, 0);
  const free = landFed(seen, me);
  const luxury = luxuryOf(seen, draft, me);
  const want = (pics: HTMLElement[], need: number, bad: boolean, said: string): HTMLElement => {
    const node = el('span', { className: `need-one${need ? '' : ' none'}${bad ? ' bad' : ''}` }, el('span', {}, ...pics), el('b', { textContent: String(need) }));
    node.dataset.hot = said;
    return node;
  };
  const root = named(button('', open, 'need-side'), `Нужно в ход: еды ${sum(mouths)}`);
  root.append(
    want(FOODS.map((good) => figure('goods', good)), sum(mouths), sum(hungry) > 0, `Еда: нужно ${sum(mouths)}, привезут ${coming}, на складе ${stock}${free ? `; рабочих на кормлении у областей ${free}` : ''}`),
    // Любая роскошь годится любому обученному (Е9): красное — только когда не хватит всей.
    ...luxury.rows.map(({ level, good, need, have }) => want([figure('goods', good)], need, luxury.short > 0 && have < need, `${titled(word('good', good))}: нужно ${need}, есть ${have} (${word('worker', level)})`)));
  root.dataset.good = 'food'; // сюда ведёт крестьянин из карточки клетки
  return root;
}
