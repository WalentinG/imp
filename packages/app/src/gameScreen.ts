// Экран партии: открытая вкладка, а под ней рамка со значками — вкладки и конец хода; страна и казна — в правой панели карты, вне карты — табличкой справа. На широком экране рамка и карточка лежат поверх карты.
import { spotlight } from './spotlight.ts';
import { POLITICS, capitalOf, provincesHeld, provincesToWin, type PoliticsState } from '@imp/rules/modules/politics';
import type { Study } from './autoStudy.ts';
import { cellCard } from './cellCard.ts';
import { countriesScreen } from './countriesScreen.ts';
import { bookScreen, picture } from './bookScreen.ts';
import { bookSheet } from './bookSheet.ts';
import { landsPage } from './bookLands.ts';
import { powersPage } from './bookPowers.ts';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { economyScreen } from './economyScreen.ts';
import { endingOf } from './ending.ts';
import { gameMenu } from './gameMenu.ts';
import { icon } from './icons.ts';
import { mapView } from './mapView.ts';
import { marketScreen } from './marketScreen.ts';
import { powerName } from './names.ts';
import { politics, type Party } from './party.ts';
import { salesIncome } from './quickSale.ts';
import { spending } from './economyNeeds.ts';
import { STOCK, type StockState } from '@imp/rules/modules/stock';
import { reportScreen } from './reportScreen.ts';
import { scienceScreen } from './scienceScreen.ts';
import { sidePanel } from './sidePanel.ts';
import { play } from './soundPlayer.ts';
import type { Sound } from './sounds.ts';
import { turnSheet } from './turnSheet.ts';
import { holdsWindow } from './holdsWindow.ts';
import { foodWindow } from './foodWindow.ts';
import { battleFront } from './battleFront.ts';
import { turnStart } from './turnStart.ts';

/** Вкладки первой версии; первая — карта с карточкой клетки, у остальных своя панель в `panes`. «Книги» среди них нет: её разделы — кнопки в карточке своей столицы. */
const TABS: readonly string[] = ['Карта', 'Хозяйство', 'Рынок', 'Наука', 'Страны'];
/** Звук вкладки: «Хозяйство» — завод, «Рынок» — гул торга, «Страны» — печать; прочие — страница. */
const TAB_SOUND: Readonly<Record<string, Sound>> = { Хозяйство: 'factory', Рынок: 'market', Страны: 'seal' };

export interface GameActions {
  /** Считает ход и возвращает новую партию. */
  endTurn(): Party;
  /** Записывает черновик приказов и возвращает партию с ним. */
  setDraft(draft: Draft): Party;
  /** Записывает цель науки и «Авто», а с ними, если дан, черновик; при «Авто» план наук строит бот. */
  setStudy(study: Study, draft?: Draft): Party;
  /** Записывает, кто в этот ход стоит без приказа, и возвращает партию с ними. */
  setResting(names: readonly string[]): Party;
  setAsleep(names: readonly string[]): Party;
  /** Сдаться: партия кончается и записывается. */
  resign(): Party;
  toStart(): void;
}

export function gameScreen(party: Party, actions: GameActions): HTMLElement {
  const top = el('header');
  /** То же на узком телефоне: строка наверху. */
  const strip = el('header', { className: 'strip' });
  const map = mapView((...tap) => card.pick(...tap), () => [strip, side.tools, dock, card.root]);
  const card = cellCard(party, { realm: (x, y) => realm(x, y), draft: (next) => show(actions.setDraft(next)), rest: (names) => show(actions.setResting(names)), sleep: (names) => show(actions.setAsleep(names)), mark: map.mark, focus: map.focus, menu: map.menu, waiting: (count) => ((idle = count), label()), supply: (where) => (where === 'make' && economy.make(), open(TABS.indexOf(where === 'make' ? 'Хозяйство' : 'Рынок'))),
    hire: (key) => hire(key === 'ships' ? 'Флот' : 'Армия'),
    goTo: ({ where, good }) => {
      const name = where === 'make' ? 'Хозяйство' : 'Рынок';
      if (where === 'make') economy.make();
      open(TABS.indexOf(name));
      requestAnimationFrame(() => spotlight(panes[name]!.root, good));
    } });
  const economy = economyScreen(party, { draft: (next) => show(actions.setDraft(next)), market: () => open(TABS.indexOf('Рынок')), land: (worker) => (open(0), card.call(worker)), food: () => void root.append(foodWindow(last, { haul: () => openHolds(last), land: (worker) => (open(0), card.call(worker)), look })), haul: () => openHolds(last) });
  const market = marketScreen(party, { draft: (next) => show(actions.setDraft(next)), holds: () => openHolds(last) });
  const science = scienceScreen(party, { draft: (next) => show(actions.setDraft(next)), study: (next, draft) => show(actions.setStudy(next, draft)) });
  const countries = countriesScreen(party, { draft: (next) => show(actions.setDraft(next)) });
  /** «Нанять ›»: «Хозяйство», раздел «Найма». */
  const hire = (section: 'Армия' | 'Флот' | 'Отряды'): void => (tome.close(), economy.hire(section), open(TABS.indexOf('Хозяйство')));
  const tome = bookSheet();
  const look = (x: number, y: number): void => (tome.close(), open(0), card.look(x, y));
  const front = battleFront((sheet) => root.append(sheet));
  const call = (kind: string): void => (tome.close(), open(0), card.call(kind));
  const book = bookScreen(party, { draft: (next) => show(actions.setDraft(next)), look, sleep: (names) => show(actions.setAsleep(names)), hire, call }, [landsPage({ look, call })]);
  /** «Державы» — со счёта областей: это гонка к победе. */
  const powers = powersPage();
  const race = { root: el('div', { className: 'bk-body' }), show: (now: Party) => void fill(race.root, powers.render(now)) };
  const openRace = (): void => tome.open(powers.name, race, last);
  /** Клетка своей столицы. */
  const capital = (now: Party): { x: number; y: number } | undefined => {
    const seen = seenOf(now);
    return seen.board.cells[capitalOf(seen.state.modules[POLITICS] as PoliticsState, now.me)];
  };
  /** Разделы «Книги» кнопками — только в карточке своей столицы. */
  function realm(x: number, y: number): HTMLElement | null {
    const home = capital(last);
    const fight = front.button(last, x, y);
    if (!home || home.x !== x || home.y !== y) return fight;
    return el('div', {}, fight, el('div', { className: 'realm' }, ...book.tabs(last).map((t) => {
      const b = button('', () => tome.open('Книга', book, last, () => book.go(t.name)), 'realm-tab');
      b.title = b.ariaLabel = t.count === undefined ? t.name : `${t.name}: ${t.count}`;
      b.append(el('span', { className: 'tpic' }, picture(t.sign)), el('span', { textContent: t.name }), t.count !== undefined ? el('small', { className: 'bk-count', textContent: String(t.count) }) : '');
      return b;
    })));
  }
  /** Панели вкладок по имени. */
  const panes: Readonly<Record<string, { root: HTMLElement; show(now: Party): void }>> = { Хозяйство: economy, Рынок: market, Наука: science, Страны: countries };
  // Итог хода (часть 10) открывается сам после хода; строка итога ведёт на клетку или вкладку.
  const result = reportScreen({
    go(line) {
      open(line.cell ? 0 : Math.max(0, TABS.indexOf(line.tab ?? '')));
      if (line.cell) card.look(line.cell.x, line.cell.y);
    },
    toStart: actions.toStart,
    done: () => turnStart(last, { front, look: card.look, draft: (next) => (show(actions.setDraft(next)), last), append: (node) => root.append(node) }),
  });
  const menu = gameMenu({ toStart: actions.toStart, resign: () => (show(actions.resign()), result.open(last)) });
  let last = party;
  let idle = 0;
  const badge = el('b');
  // «Закончить ход» сперва открывает лист «Конец хода»: что будет и во что обойдётся; ход — его кнопкой.
  const finish = (): void => (open(0), show(actions.endTurn()), result.open(last));
  const sheet = turnSheet();
  /** Окно «Трюмы» поверх экрана; `after` — кто ещё перерисуется с новой партией. */
  const openHolds = (now: Party, after?: (next: Party) => void): void => void root.append(holdsWindow(now, (next) => {
    const changed = actions.setDraft(next);
    show(changed);
    after?.(changed);
    return changed;
  }));
  const end = button('', () => (play('page'), sheet.open(last, { waiters: card.waiters().map((w) => ({ ...w, go: () => (open(0), w.go()) })), go: finish, wait: () => open(0), look: (cell) => (open(0), card.look(cell.x, cell.y)), tab: (name) => open(Math.max(0, TABS.indexOf(name))), holds: openHolds })), 'turn');
  end.append(el('img', { src: 'art/frame/turn.svg', alt: '' }), badge);
  /** Конец хода; кружок — сколько отрядов, полков и кораблей ждут приказа. */
  function label(): void {
    const over = endingOf(last) !== null;
    end.disabled = over;
    badge.hidden = over || !idle;
    badge.textContent = String(idle);
    end.title = end.ariaLabel = over ? 'Партия окончена' : idle ? `Закончить ход, ждут приказа: ${idle}` : 'Закончить ход';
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
    map.root.hidden = side.root.hidden = index !== 0;
    for (const [name, pane] of Object.entries(panes)) pane.root.hidden = name !== tab;
    refresh();
  };
  TABS.forEach((name, i) => {
    const item = button('', () => (tab !== name && play(TAB_SOUND[name] ?? 'page'), open(i)));
    item.title = item.ariaLabel = name;
    item.append(icon(name)!);
    tabs.append(item);
  });

  function show(now: Party): void {
    const { game, me } = (last = now);
    const seen = seenOf(now);
    // Казна — за вычетом всего, что запланировано на этот ход.
    const money = ((seen.state.modules[STOCK] as StockState)[me]?.money ?? 0) - (spending(seen, now.draft, me).money ?? 0);
    const income = salesIncome(seen, now.draft, me);
    const [held, goal] = [provincesHeld(game.state.settings, politics(game), me), provincesToWin(game.board, game.state.settings)];
    const flag = `art/flags/${me}.svg`;
    const who = (): HTMLElement => {
      const node = button('', () => result.open(last), 'who');
      node.append(el('img', { className: 'flag', src: flag, alt: '' }), String(game.state.year));
      node.title = node.ariaLabel = `${powerName(me)}, ${game.state.year}: итог хода`;
      return node;
    };
    const sum = (sign: string, text: string, name: string, className = '', gain = 0): HTMLElement => el('span', { className, title: name, role: 'img', ariaLabel: name }, icon(sign), text, gain > 0 && el('small', { className: 'gain', textContent: `+${gain.toLocaleString('ru-RU')}` }));
    const score = (): HTMLElement => {
      const b = button('', openRace, 'race');
      const said = `области: ${held}, для победы нужно ${goal}; счёт держав`;
      b.title = b.ariaLabel = said;
      b.append(icon('capital')!, `${held}/${goal}`);
      return b;
    };
    const sums = (): HTMLElement[] => [score(), sum('money', String(money), income ? `казна: ${money}, продажи хода дадут ещё +${income}` : `казна: ${money}`, money < 0 ? 'owe' : '', income)];
    for (const line of [top, strip]) line.replaceChildren(who(), ...sums());
    side.realm(powerName(me), flag, `${game.state.year} год · ход ${game.state.turn}`, sums());
    map.show(game, me, now.draft);
    map.mark({ battles: front.spots(now) });
    card.show(now);
    tome.show(now);
    for (const name of Object.keys(panes)) stale.add(name);
    refresh();
  }

  const side = sidePanel({ mini: map.mini, card: card.root, zoom: map.zoom, home: () => {
    const at = capital(last);
    if (at) card.look(at.x, at.y);
    else map.home();
  }, report: () => result.open(last), menu: () => menu.open(last) });
  // Рамка со вкладками одна и та же на всех вкладках: страна и казна вне карты — отдельной табличкой справа, на месте правой панели карты.
  const dock = el('footer', { className: 'dock framed' }, tabs, end);
  const purse = el('aside', { className: 'purse framed' }, top);
  const root = el('main', { className: 'game' }, map.root, ...Object.values(panes).map((pane) => pane.root), side.root, strip, dock, purse, result.root, tome.root, menu.root, sheet.root);
  open(0);
  show(party);
  if (endingOf(party)) result.open(party);
  return root;
}
