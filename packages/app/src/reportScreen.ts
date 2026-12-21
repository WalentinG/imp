// Экран итога хода: открывается сам после «Закончить ход». Слева — власть над Старым Светом и карта, справа — события хода; в конце партии сверху — чем она кончилась.
import { button, el, fill } from './dom.ts';
import { seenOf } from './draft.ts';
import type { Party } from './party.ts';
import { standingView } from './standingView.ts';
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
  const root = el('section', { className: 'eco book report', hidden: true });
  const close = (): void => void (root.hidden = true);

  function row(line: Line): HTMLElement {
    const leads = line.cell || line.tab;
    const item = el('li', { className: [line.bad ? 'warn' : '', leads ? 'leads' : ''].join(' ').trim() }, line.text, !!leads && el('i', { textContent: '›' }));
    if (leads) item.onclick = () => (close(), actions.go(line));
    return item;
  }

  return {
    root,
    open(party) {
      const { ending, lines } = report(party);
      const { turn, year } = party.game.state;
      const parts = RANKS.flatMap((title, rank) => {
        const own = lines.filter((line) => line.rank === rank);
        return own.length ? [el('h4', { textContent: title }), el('ul', {}, ...own.map(row))] : [];
      });
      fill(
        root,
        el('div', { className: 'left' },
          el('h2', {}, el('span', { textContent: ending ? 'Конец партии' : turn > 1 ? `Итог хода ${turn - 1}` : 'Первый ход' }), el('small', { textContent: `${year} год` })),
          ending && el('p', { textContent: ending.text, className: `ending ${ending.kind}` }),
          standingView(party, seenOf(party))),
        el('div', { className: 'right' },
          el('div', { className: 'news' }, ...(parts.length ? parts : [el('p', { textContent: 'Ничего заметного не случилось.', className: 'soft' })])),
          el('div', { className: 'closing' },
            ending && button('Новая партия', actions.toStart, 'wide main'),
            button(ending ? 'Посмотреть карту' : 'Дальше', close, ending ? 'wide' : 'wide main'),
            !ending && button('К началу', actions.toStart, 'wide'))),
      );
      root.hidden = false;
      root.scrollTop = 0;
    },
  };
}
