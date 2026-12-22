// Панель выбранного отряда: фигура, имя и кнопки-значки. Работу дают касанием местности (`tapActions.ts`), списка работ здесь нет.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { unitName, workName } from './names.ts';
import { bill, hourglass } from './tapMenu.ts';
import type { Source } from './shortage.ts';
import { orderBar } from './orderBar.ts';
import { unitBrief, unitCosts } from './unitCosts.ts';
import { shortly } from './unitOrders.ts';
import { unitWindow } from './unitWindow.ts';

export interface UnitActions {
  /** Полки или корабли на той же клетке: их картинка и переход к ним. */
  readonly troops: { readonly sign: HTMLElement | null; go(): void } | null;
  cancel(unit: Unit): void;
  /** Туда, где дадут недостающий товар: «Хозяйство», «Рынок» или отряд на карте. */
  supply(source: Source): void;
  next(): void;
  /** Готов: стоит до конца хода. `null` — уже стоит. */
  readonly skip: (() => void) | null;
  /** Г6: не ждать приказа, пока не разбудят. */
  sleep(): void;
  /** Г6: распустить; затраты не вернут, поэтому сперва `ask`. */
  disband(): void;
  ask(on: boolean): void;
  close(): void;
}

export function unitPanel(seen: Game, unit: Unit, draft: Draft, others: number, asking: boolean, actions: UnitActions): HTMLElement {
  const given = orderOf(draft, unit.id);
  const busy = (seen.state.modules[CIVILIANS] as CiviliansState).works.find((w) => w.unit === unit.id);
  const close = button('✕', actions.close, 'x');
  close.title = close.ariaLabel = 'Снять выбор';
  const free = !busy && !given;
  // Занят или с приказом: что делает, почём и сколько ходов.
  const doing = (): HTMLElement | null => busy ? el('div', { className: 'doing' }, el('span', { textContent: workName(busy.kind) }), hourglass(String(busy.turnsLeft)))
    : given ? el('div', { className: 'doing' }, el('span', { textContent: shortly(given) }), bill(seen, draft, unit.power, { order: given })) : null;
  const troops = actions.troops && el('button', { type: 'button', className: 'tool troops', title: 'Войска здесь', ariaLabel: 'Войска здесь', onclick: actions.troops.go }, actions.troops.sign);
  const costs = (supply = actions.supply): HTMLElement | null => (busy ? null : unitCosts(seen, draft, unit, supply));
  const full = costs();
  const details = (): void => {
    const win = unitWindow(titled(unitName(unit.kind)), figure('units', unit.kind));
    // Место на телефоне — для частых приказов: «Распустить» здесь.
    const gone = given?.order === 'disband' ? null : button('Распустить отряд', () => (win.close(), actions.ask(true)), 'parting');
    win.show(costs((source) => (win.close(), actions.supply(source))), gone);
    document.body.append(win.root);
  };
  // Узкий телефон: вместо таблицы — одна строка: приказ, остаток или где есть работа — и «Детали», карта остаётся видна.
  const brief = el('div', { className: 'brief' }, doing() ?? unitBrief(seen, draft, unit),
    full && button('Детали ›', details, 'more'));
  return el('div', { className: 'unit' },
    el('div', { className: 'face' }, figure('units', unit.kind)),
    el('div', { className: 'say' },
      el('h3', { textContent: titled(unitName(unit.kind)) }),
      doing(),
      asking ? el('div', { className: 'sure' }, el('span', { textContent: 'Распустить? Затраты не вернут' }), button('Да', actions.disband, 'yes'), button('Нет', () => actions.ask(false)))
        : orderBar({ name: 'disband', label: 'Распустить отряд', go: given?.order === 'disband' ? null : () => actions.ask(true) },
          { name: 'next', label: others ? `Следующий, ждут приказа: ${others}` : 'Больше никто не ждёт', go: others ? actions.next : null, count: others },
          given ? { name: 'undo', label: 'Отменить приказ', go: () => actions.cancel(unit) } : { name: 'done', label: 'Готов: стоит этот ход', go: free ? actions.skip : null },
          { name: 'stay', label: 'Спать: не ждёт приказа, пока не разбудят', go: free ? actions.sleep : null },
          troops || null)),
    close,
    brief,
    full);
}
