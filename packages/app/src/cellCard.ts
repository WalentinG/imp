// Карточка клетки снизу: что на клетке, кнопки приказов своим отрядам, выбор второй клетки, отмена приказа.
import type { Unit } from '@imp/rules/modules/civilians';
import { cellInfo } from './cellInfo.ts';
import { button, el, fill } from './dom.ts';
import { check, drop, orderOf, put, seenOf, type Draft } from './draft.ts';
import { unitName } from './names.ts';
import type { Party } from './party.ts';
import { aimed, choices, describe, targets } from './unitOrders.ts';

export interface CardActions {
  /** Записать новый черновик; экран в ответ зовёт `show`. */
  draft(next: Draft): void;
  /** Подсветить клетки на карте. */
  hint(cells: readonly { x: number; y: number }[]): void;
}

export interface CellCard {
  readonly root: HTMLElement;
  /** Касание клетки на карте. */
  pick(x: number, y: number): void;
  show(party: Party): void;
}

export function cellCard(first: Party, actions: CardActions): CellCard {
  const root = el('section', { className: 'card' });
  let party = first;
  let picked: { x: number; y: number } | null = null;
  /** Приказ ждёт вторую клетку. */
  let aim: { unit: Unit; order: string } | null = null;
  let note = '';

  const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });
  const stopAim = (): void => {
    aim = null;
    note = '';
    actions.hint([]);
  };

  function unitRow(unit: Unit): HTMLElement {
    const seen = seenOf(party);
    const given = orderOf(party.draft, unit.id);
    const name = unitName(unit.kind);
    if (given) return el('div', { className: 'acts' }, el('b', { textContent: `${name}: ${describe(given)}` }), button('Отменить приказ', () => actions.draft(drop(party.draft, unit.id))));
    const buttons = choices(seen, unit).map(({ label, order, verdict }) => {
      const go = (): void => {
        if (typeof order !== 'string') return actions.draft(put(party.draft, order));
        aim = { unit, order };
        actions.hint(order === 'road' ? targets(seen, unit, order) : []);
        render();
      };
      const b = button(verdict.ok ? label : `${label} — ${verdict.reason}`, go);
      b.disabled = !verdict.ok;
      return b;
    });
    return el('div', { className: 'acts' }, el('b', { textContent: name }), ...buttons);
  }

  function render(): void {
    if (aim) {
      const ask = aim.order === 'road' ? 'дорога — коснитесь соседней клетки' : 'куда идти — коснитесь клетки';
      fill(root, line(`${unitName(aim.unit.kind)}: ${ask}`), note ? line(note, 'warn') : null, el('div', { className: 'acts' }, button('Отмена', () => (stopAim(), render()))));
      return;
    }
    if (!picked) return void fill(root, line('Коснитесь клетки.'));
    const info = cellInfo(party.game, seenOf(party), party.me, picked.x, picked.y);
    fill(root, ...info.lines.map((text) => line(text)), ...info.units.map(unitRow));
  }

  render();
  return {
    root,
    pick(x, y) {
      if (!aim) {
        picked = { x, y };
        return render();
      }
      const order = aimed(aim.unit, aim.order, x, y);
      const verdict = check(seenOf(party), order);
      if (!verdict.ok) {
        note = `Нельзя: ${verdict.reason}.`;
        return render();
      }
      // Карточка возвращается к отряду: там виден приказ и его отмена. Рамка на карте остаётся на цели.
      const home = party.game.board.cells[aim.unit.cell]!;
      picked = { x: home.x, y: home.y };
      stopAim();
      actions.draft(put(party.draft, order));
    },
    show(now) {
      // Новый ход: недоделанный выбор клетки сбрасывается.
      if (now.game !== party.game) stopAim();
      party = now;
      render();
    },
  };
}
