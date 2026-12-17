// Экран итога хода: открывается сам после «Закончить ход»; в конце партии сверху — чем она кончилась.
import { button, el, fill } from './dom.ts';
import type { Party } from './party.ts';
import { RANKS, report, type Line } from './turnReport.ts';

export interface ReportActions {
  /** Строка ведёт на свою клетку или вкладку; экран итога перед этим закрывается. */
  go(line: Line): void;
  toStart(): void;
}

export interface ReportScreen {
  readonly root: HTMLElement;
  /** Показать итог последнего хода партии. */
  open(party: Party): void;
}

export function reportScreen(actions: ReportActions): ReportScreen {
  const root = el('section', { className: 'report', hidden: true });
  const close = (): void => void (root.hidden = true);

  function row(line: Line): HTMLElement {
    const leads = line.cell || line.tab;
    const text = `${line.text}${line.cell ? ` · (${line.cell.x}, ${line.cell.y})` : ''}${leads ? ' ›' : ''}`;
    const item = el('li', { textContent: text, className: line.bad ? 'warn' : '' });
    if (leads) item.onclick = () => (close(), actions.go(line));
    return item;
  }

  return {
    root,
    open(party) {
      const { ending, lines } = report(party);
      const parts = RANKS.flatMap((title, rank) => {
        const own = lines.filter((line) => line.rank === rank);
        return own.length ? [el('h3', { textContent: title }), el('ul', {}, ...own.map(row))] : [];
      });
      fill(
        root,
        el('h2', { textContent: ending ? 'Конец партии' : party.game.state.turn > 1 ? `Итог хода ${party.game.state.turn - 1}` : 'Первый ход' }),
        ending && el('p', { textContent: ending.text, className: `ending ${ending.kind}` }),
        ...(parts.length ? parts : [el('p', { textContent: 'Ничего заметного не случилось.', className: 'note' })]),
        ending && button('Новая партия', actions.toStart, 'wide main'),
        button(ending ? 'Посмотреть карту' : 'Дальше', close, ending ? 'wide' : 'wide main'),
        !ending && button('К началу', actions.toStart, 'wide'),
      );
      root.hidden = false;
      root.scrollTop = 0;
    },
  };
}
