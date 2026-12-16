// Панель выбранного отряда: картинка, что он умеет, цена и склад, кнопки. Что можно — решает `unitOrders.ts`.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { icon } from './icons.ts';
import { unitName, workName } from './names.ts';
import { plain } from './orderWords.ts';
import { choices, shortly, specOf, type Spec } from './unitOrders.ts';
import { word } from './words.ts';

export interface UnitActions {
  give(order: Order): void;
  cancel(unit: Unit): void;
  next(): void;
  skip(): void;
  close(): void;
}

const HOW: Readonly<Record<string, readonly [some: string, none: string]>> = {
  builder: ['Коснитесь клетки с молотом: строитель сразу начнёт там работу.', 'Строить сейчас нечего: не хватает материалов или наук.'],
  engineer: ['Соседняя клетка со значком — дорога. Дальняя своя клетка — переход.', 'Дорогу вести некуда или нет материалов. Дальняя своя клетка — переход.'],
  explorer: ['Клетка с киркой — сразу разведает руду, со стрелкой — откроет соседние земли.', 'Разведывать больше нечего.'],
  railBuilder: ['Соседняя клетка со значком — рельсы поверх дороги.', 'Рельсы вести некуда: нужны дорога, наука и материалы.'],
  merchant: ['Коснитесь клетки с монетой, чтобы купить землю.', 'Покупать пока нечего: нужно посольство в стране.'],
};

const costText = (spec: Spec): string => [...Object.entries(spec.cost).map(([good, n]) => `${word('good', good)} ${n}`), `ходов: ${spec.turns}`].join(' · ');

/** Склад за вычетом приказов отрядам в черновике: доски и металлы, на которые идут стройки. */
function left(seen: Game, me: string, draft: Draft): string {
  const stock = (seen.state.modules[STOCK] as StockState)[me] as unknown as Record<string, number>;
  const spent = (good: string): number => draft.reduce((sum, order) => sum + (order.unit ? specOf(seen, order)?.cost[good] ?? 0 : 0), 0);
  return ['lumber', 'castIron'].map((good) => `${word('good', good)} ${(stock[good] ?? 0) - spent(good)}`).join(' · ');
}

export function unitPanel(seen: Game, unit: Unit, draft: Draft, works: readonly Order[], queue: number, note: string, actions: UnitActions): HTMLElement {
  const given = orderOf(draft, unit.id);
  const busy = (seen.state.modules[CIVILIANS] as CiviliansState).works.find((w) => w.unit === unit.id);
  const name = unitName(unit.kind);
  const title = el('b', { textContent: name[0]!.toUpperCase() + name.slice(1) });
  const text = (line: string, className = ''): HTMLElement => el('p', { textContent: line, className });
  const close = button('✕', actions.close, 'x');
  close.title = 'Снять выбор';
  const body: (HTMLElement | null)[] = [];
  const acts: HTMLElement[] = [];

  if (busy) body.push(text(`Работает: ${workName(busy.kind)}, осталось ходов: ${busy.turnsLeft}.`));
  else if (given) {
    const spec = specOf(seen, given);
    body.push(text(`Приказ: ${shortly(given)}${spec ? ` · ${costText(spec)}` : ''}`));
    acts.push(button('Отменить приказ', () => actions.cancel(unit)));
  } else {
    const [some, none] = HOW[unit.kind] ?? ['Коснитесь клетки, куда идти.', ''];
    body.push(note ? text(note, 'warn') : text(works.length ? some : none));
    const spec = works.length ? specOf(seen, works[0]!) : null;
    if (spec) body.push(text(`${shortly(works[0]!)}: ${costText(spec)}. На складе: ${left(seen, unit.power, draft)}`, 'note'));
    for (const { label, order, verdict } of choices(seen, unit)) {
      const cost = specOf(seen, order);
      if (verdict.ok) acts.push(button(`${label}${cost ? ` (${costText(cost)})` : ''}`, () => actions.give(order)));
      else body.push(text(`${label} здесь нельзя: ${plain(verdict.reason)}.`, 'note'));
    }
    acts.push(button('Пусть стоит', actions.skip));
  }
  const others = given || busy ? queue : queue - 1;
  if (others > 0) acts.push(button(`Следующий › ${others}`, actions.next, 'main'));
  return el('div', { className: 'unit' }, el('span', { className: 'face' }, icon(unit.kind)), el('div', {}, title, ...body, acts.length ? el('div', { className: 'acts' }, ...acts) : null), close);
}
