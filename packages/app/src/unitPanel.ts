// Панель выбранного отряда: фигура, что нажать, список работ с ценой, кнопки. Что можно — решают `unitOrders.ts` и `unitServices.ts`.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { unitName, workName } from './names.ts';
import { serviceList, type ServiceActions } from './serviceList.ts';
import { shortly } from './unitOrders.ts';
import type { Service } from './unitServices.ts';

export interface UnitActions extends ServiceActions {
  cancel(unit: Unit): void;
  next(): void;
  skip(): void;
  close(): void;
}

/** Что нажать: есть работа касанием клетки — и нет. */
const HOW: Readonly<Record<string, readonly [some: string, none: string]>> = {
  builder: ['Коснитесь светлой клетки: там начнётся стройка.', 'Строить сейчас нечего.'],
  engineer: ['Светлая клетка — дорога, дальняя своя — переход.', 'Дальняя своя клетка — переход.'],
  explorer: ['Коснитесь светлой клетки: он её разведает.', 'Разведывать больше нечего.'],
  railBuilder: ['Светлая клетка — рельсы поверх дороги.', 'Рельсы вести некуда.'],
  merchant: ['Коснитесь светлой клетки, чтобы купить землю.', 'Покупать пока нечего: нужно посольство в стране.'],
};

export function unitPanel(seen: Game, unit: Unit, draft: Draft, list: readonly Service[], chosen: string | null, others: number, note: string, actions: UnitActions): HTMLElement {
  const given = orderOf(draft, unit.id);
  const busy = (seen.state.modules[CIVILIANS] as CiviliansState).works.find((w) => w.unit === unit.id);
  const text = (line: string, className = ''): HTMLElement => el('p', { textContent: line, className });
  const close = button('✕', actions.close, 'x');
  close.title = close.ariaLabel = 'Снять выбор';
  const free = !busy && !given;
  const [some, none] = HOW[unit.kind] ?? ['Коснитесь клетки, куда идти.', ''];
  const said = busy ? text(`Работает: ${workName(busy.kind)}, осталось ходов: ${busy.turnsLeft}.`)
    : given ? text(`Приказ: ${shortly(given)}.`)
    : note ? text(note, 'warn') : text(list.some((s) => s.works.length) ? some : none);
  const acts = [
    !!given && button('Отменить приказ', () => actions.cancel(unit)),
    free && button('Пусть стоит', actions.skip),
    others > 0 && button(`Следующий › ${others}`, actions.next, 'main'),
  ];
  return el('div', { className: 'unit' },
    el('div', { className: 'face' }, figure('units', unit.kind)),
    el('div', { className: 'say' }, el('b', { textContent: titled(unitName(unit.kind)) }), said),
    close,
    el('div', { className: 'acts' }, ...acts),
    free && serviceList(seen, unit, draft, list, chosen, actions));
}
