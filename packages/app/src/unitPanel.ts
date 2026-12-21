// Панель выбранного отряда: фигура, имя и кнопки-значки. Работу дают касанием местности (`tapActions.ts`), списка работ здесь нет.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { brass, button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { unitName, workName } from './names.ts';
import { bill, hourglass } from './tapMenu.ts';
import type { Source } from './shortage.ts';
import { unitCosts, unitStock } from './unitCosts.ts';
import { shortly } from './unitOrders.ts';
import { unitWindow } from './unitWindow.ts';

export interface UnitActions {
  /** Полки или корабли на той же клетке: их картинка и переход к ним. */
  readonly troops: { readonly sign: HTMLElement | null; go(): void } | null;
  cancel(unit: Unit): void;
  /** Туда, где дадут недостающий товар: «Хозяйство», «Рынок» или отряд на карте. */
  supply(source: Source): void;
  next(): void;
  skip(): void;
  close(): void;
}

export function unitPanel(seen: Game, unit: Unit, draft: Draft, others: number, actions: UnitActions): HTMLElement {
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
    win.show(costs((source) => (win.close(), actions.supply(source))));
    document.body.append(win.root);
  };
  // Узкий телефон: вместо склада и работ — одна строка — приказ или остаток — и «Детали», карта остаётся видна.
  const brief = el('div', { className: 'brief' }, doing() ?? unitStock(seen, draft, unit),
    full && button('Детали ›', details, 'more'));
  return el('div', { className: 'unit' },
    el('div', { className: 'face' }, figure('units', unit.kind)),
    el('div', { className: 'say' },
      el('h3', { textContent: titled(unitName(unit.kind)) }),
      doing(),
      el('div', { className: 'does' },
        given ? brass('undo', 'Отменить приказ', () => actions.cancel(unit)) : null,
        free && brass('stay', 'Пусть стоит до конца хода', actions.skip),
        others > 0 && brass('next', `Следующий, ждут приказа: ${others}`, actions.next, others),
        troops)),
    close,
    brief,
    full);
}
