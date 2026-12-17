// Панель выбранного отряда: фигура, имя, кнопки-значки и работы плитками. Что можно — решают `unitOrders.ts` и `unitServices.ts`.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { brass, button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { unitName, workName } from './names.ts';
import { hourglass, serviceList, type ServiceActions } from './serviceList.ts';
import { shortly, specOf } from './unitOrders.ts';
import type { Service } from './unitServices.ts';

export interface UnitActions extends ServiceActions {
  /** Полки или корабли на той же клетке: их картинка и переход к ним. */
  readonly troops: { readonly sign: HTMLElement | null; go(): void } | null;
  cancel(unit: Unit): void;
  next(): void;
  skip(): void;
  close(): void;
}

export function unitPanel(seen: Game, unit: Unit, draft: Draft, list: readonly Service[], chosen: string | null, others: number, note: string, actions: UnitActions): HTMLElement {
  const given = orderOf(draft, unit.id);
  const busy = (seen.state.modules[CIVILIANS] as CiviliansState).works.find((w) => w.unit === unit.id);
  const close = button('✕', actions.close, 'x');
  close.title = close.ariaLabel = 'Снять выбор';
  const free = !busy && !given;
  const spec = given && specOf(seen, given);
  // Занят или с приказом: что делает и сколько ходов.
  const doing = busy ? el('div', { className: 'doing' }, el('span', { textContent: workName(busy.kind) }), hourglass(String(busy.turnsLeft)))
    : given ? el('div', { className: 'doing' }, el('span', { textContent: shortly(given) }), spec ? hourglass(String(spec.turns)) : null) : null;
  const troops = actions.troops && el('button', { type: 'button', className: 'tool troops', title: 'Войска здесь', ariaLabel: 'Войска здесь', onclick: actions.troops.go }, actions.troops.sign);
  return el('div', { className: 'unit' },
    el('div', { className: 'face' }, figure('units', unit.kind)),
    el('div', { className: 'say' },
      el('h3', { textContent: titled(unitName(unit.kind)) }),
      doing,
      el('div', { className: 'does' },
        given ? brass('undo', 'Отменить приказ', () => actions.cancel(unit)) : null,
        free && brass('stay', 'Пусть стоит до конца хода', actions.skip),
        others > 0 && brass('next', `Следующий, ждут приказа: ${others}`, actions.next, others),
        troops)),
    close,
    free && note ? el('p', { className: 'warn', textContent: note }) : null,
    free && serviceList(seen, unit, draft, list, chosen, actions));
}
