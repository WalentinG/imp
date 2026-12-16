// Карточка клетки снизу: что на клетке, кнопки приказов своим отрядам, выбор второй клетки, отмена приказа.
// Строки о полках и кораблях — из `forceCard.ts`.
import type { Unit } from '@imp/rules/modules/civilians';
import { cellInfo } from './cellInfo.ts';
import { button, el, fill } from './dom.ts';
import { check, drop, orderOf, put, seenOf, type Draft } from './draft.ts';
import { forceCard, type Aim } from './forceCard.ts';
import { icon } from './icons.ts';
import { unitName } from './names.ts';
import { plain } from './orderWords.ts';
import type { Party } from './party.ts';
import { canAim } from './unknown.ts';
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
  let aim: Aim | null = null;
  let note = '';

  const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });
  const stopAim = (): void => {
    aim = null;
    note = '';
    actions.hint([]);
  };

  const takeAim = (next: Aim): void => {
    aim = next;
    actions.hint(next.hints);
    render();
  };
  const force = forceCard({ draft: (next) => actions.draft(next), aim: takeAim, redraw: () => render() });

  function unitRow(unit: Unit): HTMLElement {
    const seen = seenOf(party);
    const given = orderOf(party.draft, unit.id);
    const name = unitName(unit.kind);
    if (given) return el('div', { className: 'acts' }, icon(unit.kind), el('b', { textContent: `${name}: ${describe(given)}` }), button('Отменить приказ', () => actions.draft(drop(party.draft, unit.id))));
    const buttons = choices(seen, unit).map(({ label, order, verdict }) => {
      const go = (): void => {
        if (typeof order !== 'string') return actions.draft(put(party.draft, order));
        const hints = targets(seen, unit, order);
        const why = unit.kind === 'merchant' ? 'продаётся земля' : 'рядом неоткрытое';
        const ask = order === 'road' ? 'дорога — коснитесь соседней клетки' : `куда идти — коснитесь клетки${hints.length ? `. Подсвечено, где ${why}: ${hints.length}` : ''}`;
        takeAim({ ask: `${name}: ${ask}`, hints, make: (x, y) => aimed(unit, order, x, y), put });
      };
      const b = button(verdict.ok ? label : `${label} — ${verdict.reason}`, go);
      b.disabled = !verdict.ok;
      return b;
    });
    return el('div', { className: 'acts' }, icon(unit.kind), el('b', { textContent: name }), ...buttons);
  }

  function render(): void {
    if (aim) {
      fill(root, line(aim.ask), note ? line(note, 'warn') : null, el('div', { className: 'acts' }, button('Отмена', () => (stopAim(), render()))));
      return;
    }
    if (!picked) return void fill(root, line('Коснитесь клетки.'));
    const info = cellInfo(party.game, seenOf(party), party.me, picked.x, picked.y);
    fill(root, ...info.lines.map((text) => line(text)), ...info.units.map(unitRow), ...force.rows(party, picked.x, picked.y));
  }

  render();
  return {
    root,
    pick(x, y) {
      if (!aim) {
        picked = { x, y };
        return render();
      }
      const { make, put: place } = aim;
      if (!canAim(seenOf(party), party.me, aim.hints, x, y)) {
        note = 'Нельзя: место не открыто.';
        return render();
      }
      const order = make(x, y);
      const verdict = check(seenOf(party), order);
      if (!verdict.ok) {
        note = `Нельзя: ${plain(verdict.reason)}.`;
        return render();
      }
      // Карточка остаётся на клетке отряда, полков или кораблей: там виден приказ и его отмена. Рамка на карте — на цели.
      stopAim();
      actions.draft(place(party.draft, order));
    },
    show(now) {
      // Новый ход: недоделанный выбор клетки сбрасывается.
      if (now.game !== party.game) stopAim();
      party = now;
      render();
    },
  };
}
