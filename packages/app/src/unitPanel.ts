// Панель выбранного отряда: фигура, имя и кнопки-значки. Работу дают касанием местности (`tapActions.ts`), списка работ здесь нет.
import type { Game, Order } from '@imp/rules';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { brass, button, el } from './dom.ts';
import { orderOf, type Draft } from './draft.ts';
import { amount, figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { unitName, workName } from './names.ts';
import { bill, hourglass } from './tapMenu.ts';
import { lacks, type Lack, type Source } from './shortage.ts';
import { shortly } from './unitOrders.ts';
import { word } from './words.ts';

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

/** Значок того, кто даст товар, — как в складе «Хозяйства». */
const SIGN: Record<Source, string> = { make: 'Хозяйство', buy: 'Рынок', builder: 'builder', engineer: 'engineer', explorer: 'explorer' };
const HOW: Record<Source, string> = { make: 'сделать в «Хозяйстве»', buy: 'купить на «Рынке»', builder: 'строитель поднимет клетку с сырьём', engineer: 'инженер проведёт дорогу к сырью', explorer: 'исследователь найдёт руду' };

/** Нет работы — нет материалов: товар с нужным числом красным и кто его даст; касание ведёт туда. */
function lackRow(list: readonly Lack[], supply: (source: Source) => void): HTMLElement {
  const item = ({ good, need, source, coming }: Lack): HTMLElement => {
    const said = `Нужно ${word('good', good)}: ${need}. ${source ? (coming ? 'Будет к следующему ходу' : titled(HOW[source])) : 'Взять неоткуда'}`;
    const tail = source && el('span', { className: coming ? 'who coming' : 'who' }, icon(SIGN[source]));
    return el('button', { type: 'button', className: coming ? 'need coming' : 'need', title: said, ariaLabel: said, disabled: !source, onclick: () => source && supply(source) }, ...amount(good, need, !coming).childNodes, tail);
  };
  return el('div', { className: 'doing lack' }, el('span', { textContent: list.every((l) => l.coming) ? 'будут через ход' : 'нет материалов' }), ...list.map(item));
}

export function unitPanel(seen: Game, unit: Unit, draft: Draft, others: number, actions: UnitActions): HTMLElement {
  const given = orderOf(draft, unit.id);
  const busy = (seen.state.modules[CIVILIANS] as CiviliansState).works.find((w) => w.unit === unit.id);
  const close = button('✕', actions.close, 'x');
  close.title = close.ariaLabel = 'Снять выбор';
  const free = !busy && !given;
  // Занят или с приказом: что делает, почём и сколько ходов.
  const doing = busy ? el('div', { className: 'doing' }, el('span', { textContent: workName(busy.kind) }), hourglass(String(busy.turnsLeft)))
    : given ? el('div', { className: 'doing' }, el('span', { textContent: shortly(given) }), bill(seen, draft, unit.power, { order: given })) : null;
  const short = free ? lacks(seen, draft, unit) : [];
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
    short.length ? lackRow(short, actions.supply) : null);
}
