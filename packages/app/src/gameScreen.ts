// Экран партии: страна и казна сверху, вкладки и «Закончить ход» снизу (на Маке — в той же полосе сверху), между ними открытая вкладка.
import { provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { cellCard } from './cellCard.ts';
import { countriesScreen } from './countriesScreen.ts';
import { button, el } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { spending } from './economyNeeds.ts';
import { economyScreen } from './economyScreen.ts';
import { endingOf } from './ending.ts';
import { icon } from './icons.ts';
import { mapView } from './mapView.ts';
import { marketScreen } from './marketScreen.ts';
import { powerName } from './names.ts';
import { politics, type Party } from './party.ts';
import { reportScreen } from './reportScreen.ts';
import { scienceScreen } from './scienceScreen.ts';

/** Вкладки первой версии; первая — карта с карточкой клетки, у остальных своя панель в `panes`. */
const TABS: readonly string[] = ['Карта', 'Хозяйство', 'Рынок', 'Наука', 'Страны'];

export interface GameActions {
  /** Считает ход и возвращает новую партию. */
  endTurn(): Party;
  /** Записывает черновик приказов и возвращает партию с ним. */
  setDraft(draft: Draft): Party;
  /** Записывает, кто в этот ход стоит без приказа, и возвращает партию с ними. */
  setResting(names: readonly string[]): Party;
  toStart(): void;
}

export function gameScreen(party: Party, actions: GameActions): HTMLElement {
  const top = el('header');
  const map = mapView((x, y) => card.pick(x, y));
  const card = cellCard(party, { draft: (next) => show(actions.setDraft(next)), rest: (names) => show(actions.setResting(names)), mark: map.mark, focus: map.focus, waiting: (count) => ((idle = count), label()) });
  const economy = economyScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const market = marketScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const science = scienceScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  const countries = countriesScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  /** Панели вкладок по имени. */
  const panes: Readonly<Record<string, { root: HTMLElement; show(now: Party): void }>> = { Хозяйство: economy, Рынок: market, Наука: science, Страны: countries };
  // Итог хода (часть 10) открывается сам после хода; строка итога ведёт на клетку или вкладку.
  const result = reportScreen({
    go(line) {
      open(line.cell ? 0 : Math.max(0, TABS.indexOf(line.tab ?? '')));
      if (line.cell) card.look(line.cell.x, line.cell.y);
    },
    toStart: actions.toStart,
  });
  let last = party;
  let idle = 0;
  const badge = el('b');
  const long = el('span', { className: 'long' });
  const short = el('span', { className: 'short' });
  const end = button('', () => (show(actions.endTurn()), result.open(last)), 'turn');
  end.append(long, short, badge);
  /** Конец хода; кружок — сколько отрядов, полков и кораблей ждут приказа. */
  function label(): void {
    const over = endingOf(last) !== null;
    end.disabled = over;
    long.textContent = over ? 'Партия окончена' : 'Закончить ход';
    short.textContent = over ? 'Конец' : 'Ход ›';
    badge.hidden = over || !idle;
    badge.textContent = String(idle);
    end.title = end.ariaLabel = badge.hidden ? long.textContent : `Закончить ход, ждут приказа: ${idle}`;
  }

  const tabs = el('nav');
  /** Вкладки, отставшие от партии: скрытая считается, только когда её открывают. */
  const stale = new Set<string>();
  let tab = '';
  const refresh = (): void => {
    if (stale.delete(tab)) panes[tab]?.show(last);
  };
  const open = (index: number): void => {
    tab = TABS[index]!;
    [...tabs.children].forEach((item, i) => {
      item.classList.toggle('on', i === index);
      item.ariaCurrent = i === index ? 'page' : null;
    });
    map.root.hidden = card.root.hidden = index !== 0;
    for (const [name, pane] of Object.entries(panes)) pane.root.hidden = name !== tab;
    refresh();
  };
  TABS.forEach((name, i) => {
    const item = button('', () => open(i));
    item.title = item.ariaLabel = name;
    item.append(icon(name)!, el('span', { textContent: name }));
    tabs.append(item);
  });

  let shown: Party['game'] | null = null;
  function show(now: Party): void {
    const { game, me } = (last = now);
    const seen = seenOf(now);
    // Казна — за вычетом приказов хозяйства этого хода.
    const money = ((seen.state.modules[STOCK] as StockState)[me]?.money ?? 0) - (spending(seen, now.draft, me).money ?? 0);
    const [held, goal] = [provincesHeld(game.state.settings, politics(game), me), provincesToWin(game.board, game.state.settings)];
    const who = button(`${powerName(me)}, ${game.state.year}`, () => result.open(last), 'who');
    who.title = 'Итог хода и выход к началу';
    const sum = (sign: string, text: string, name: string, className = ''): HTMLElement => el('span', { className, title: name, role: 'img', ariaLabel: name }, icon(sign), text);
    top.replaceChildren(who, el('span', { className: 'sums' }, sum('capital', `${held}/${goal}`, `области: ${held}, для победы нужно ${goal}`), sum('money', String(money), `казна: ${money}`, money < 0 ? 'owe' : '')));
    // Черновик карту не меняет: она перерисовывается только с новым ходом.
    if (game !== shown) map.show((shown = game), me);
    card.show(now);
    for (const name of Object.keys(panes)) stale.add(name);
    refresh();
  }

  const root = el('main', { className: 'game' }, top, map.root, ...Object.values(panes).map((pane) => pane.root), card.root, el('footer', {}, tabs, end), result.root);
  open(0);
  show(party);
  if (endingOf(party)) result.open(party);
  return root;
}
