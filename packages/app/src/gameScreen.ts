// Экран партии: строка сверху, вкладки, карта, карточка клетки, «Закончить ход».
import { seenBy } from '@imp/rules';
import { provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { cellCard } from './cellCard.ts';
import { button, el } from './dom.ts';
import type { Draft } from './draft.ts';
import { economyScreen } from './economyScreen.ts';
import { endingOf } from './ending.ts';
import { mapView } from './mapView.ts';
import { marketScreen } from './marketScreen.ts';
import { powerName } from './names.ts';
import { politics, type Party } from './party.ts';
import { reportScreen } from './reportScreen.ts';
import { scienceScreen } from './scienceScreen.ts';

/** Вкладки первой версии; у каждой, кроме карты, — номер части плана, где она появится. */
const TABS: readonly (readonly [name: string, part: number])[] = [['Карта', 0], ['Хозяйство', 6], ['Рынок', 7], ['Наука', 7], ['Страны', 8]];

export interface GameActions {
  /** Считает ход и возвращает новую партию. */
  endTurn(): Party;
  /** Записывает черновик приказов и возвращает партию с ним. */
  setDraft(draft: Draft): Party;
  toStart(): void;
}

export function gameScreen(party: Party, actions: GameActions): HTMLElement {
  const top = el('header');
  const map = mapView(party.game, (x, y) => card.pick(x, y));
  const card = cellCard(party, { draft: (next) => show(actions.setDraft(next)), hint: map.hint });
  const economy = economyScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const market = marketScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const science = scienceScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  /** Готовые вкладки по имени; у остальных — заглушка. */
  const panes: Readonly<Record<string, { root: HTMLElement; show(now: Party): void }>> = { Хозяйство: economy, Рынок: market, Наука: science };
  const stub = el('p', { className: 'stub' });
  // Итог хода (часть 10) открывается сам после хода; строка итога ведёт на клетку или вкладку.
  const result = reportScreen({
    go(line) {
      open(line.cell ? 0 : Math.max(0, TABS.findIndex(([name]) => name === line.tab)));
      if (line.cell) (map.hint([line.cell]), card.pick(line.cell.x, line.cell.y));
    },
    toStart: actions.toStart,
  });
  let last = party;
  const end = button('Закончить ход', () => (show(actions.endTurn()), result.open(last)), 'wide main');

  const tabs = el('nav');
  const open = (index: number): void => {
    const [name, part] = TABS[index]!;
    [...tabs.children].forEach((tab, i) => tab.classList.toggle('on', i === index));
    map.root.hidden = card.root.hidden = part !== 0;
    for (const [tab, pane] of Object.entries(panes)) pane.root.hidden = tab !== name;
    stub.hidden = part === 0 || name in panes;
    stub.textContent = `«${name}» появится в части ${part} плана экрана.`;
  };
  TABS.forEach(([name], i) => tabs.append(button(name, () => open(i))));

  let shown: Party['game'] | null = null;
  function show(now: Party): void {
    const { game, me } = (last = now);
    const money = (seenBy(game, me).state.modules[STOCK] as StockState)[me]?.money ?? 0;
    const over = endingOf(now)?.text ?? null;
    top.replaceChildren(
      button('☰', actions.toStart),
      ...(now.events.length ? [button('Итог', () => result.open(last))] : []),
      el('span', { textContent: `${powerName(me)} · ${game.state.year} · ход ${game.state.turn}` }),
      el('span', { textContent: `казна ${money} · области ${provincesHeld(game.state.settings, politics(game), me)} / ${provincesToWin(game.board, game.state.settings)}` }),
    );
    end.disabled = over !== null;
    end.textContent = over ? 'Партия окончена' : `Закончить ход${now.draft.length ? ` · приказов: ${now.draft.length}` : ''}`;
    // Черновик карту не меняет: она перерисовывается только с новым ходом.
    if (game !== shown) map.show((shown = game), me);
    card.show(now);
    for (const pane of Object.values(panes)) pane.show(now);
  }

  const root = el('main', { className: 'game' }, top, tabs, map.root, ...Object.values(panes).map((pane) => pane.root), stub, card.root, end, result.root);
  open(0);
  show(party);
  if (endingOf(party)) result.open(party);
  return root;
}
