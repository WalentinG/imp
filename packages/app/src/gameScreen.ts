// Экран партии: карта или экран меню на каркасе (`shell.ts`), под ними меню-лента (`menuRibbon.ts`) — одна на всех. Страна и казна — в правой панели карты, на экранах — на верхней ленте каркаса.
import { spotlight } from './spotlight.ts';
import { POLITICS, capitalOf, provincesHeld, provincesToWin, type PoliticsState } from '@imp/rules/modules/politics';
import type { Order } from '@imp/rules';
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
import { fit } from './fit.ts';
import { gameMenu } from './gameMenu.ts';
import { haulScreen } from './haulScreen.ts';
import { icon } from './icons.ts';
import { mapView } from './mapView.ts';
import { marketScreen } from './marketScreen.ts';
import { menuRibbon, TABS, type Tab } from './menuRibbon.ts';
import { powerName } from './names.ts';
import { offersAfter } from './offers.ts';
import { offerScreen } from './offerScreen.ts';
import { politics, type Party } from './party.ts';
import { purseOf } from './purse.ts';
import { reportScreen } from './reportScreen.ts';
import { scienceScreen } from './scienceScreen.ts';
import { watchHot, type ShellExits } from './shell.ts';
import { sidePanel } from './sidePanel.ts';
import { play } from './soundPlayer.ts';
import type { Sound } from './sounds.ts';
import type { IdleSpot } from './idleSpots.ts';
import { onTechLink } from './techLink.ts';
import { treatiesAsked } from './truce.ts';
import { turnSheet } from './turnSheet.ts';
import type { Told } from './told.ts';
import { foodWindow } from './foodWindow.ts';
import { battleFront } from './battleFront.ts';
import { ownLandings } from './landings.ts';
import { turnStart } from './turnStart.ts';
import { unhurried } from './unhurried.ts';
import { watchPress } from './press.ts';

/** Ход считается не меньше стольких мс: часы успевают перевернуться (`.flip`, shell.css). */
const TURN_LEAST = 600;

/** Открыта карта или экран меню. */
type Place = 'Карта' | Tab;
const placeOf = (name: string | undefined): Place => TABS.find((tab) => tab === name) ?? 'Карта';
/** Звук вкладки: «Перевозка» — волны, «Хозяйство» — завод, «Рынок» — гул торга, «Страны» — печать; прочие — страница. */
const TAB_SOUND: Readonly<Record<string, Sound>> = { Перевозка: 'waves', Хозяйство: 'factory', Рынок: 'market', Страны: 'seal' };

export interface GameActions {
  /** Считает ход и возвращает новую партию; `told` — о чём лист «Перед концом хода» больше не говорит. */
  endTurn(told: Told, rivals: readonly Order[]): Party;
  /** Что решили соперники на этот ход; партию не меняет. */
  rivals(): Order[];
  /** Записывает черновик приказов и возвращает партию с ним. */
  setDraft(draft: Draft): Party;
  /** Записывает цель науки и «Авто», а с ними, если дан, черновик; при «Авто» план наук строит бот. */
  setStudy(study: Study, draft?: Draft): Party;
  /** Записывает, кто в этот ход стоит без приказа, и возвращает партию с ними. */
  setResting(names: readonly string[]): Party;
  setAsleep(names: readonly string[]): Party;
  /** Сдаться: партия кончается и записывается. */
  resign(): Party;
  /** Скачать журнал партий. */
  journal(): Promise<void>;
  toStart(): void;
}

export function gameScreen(party: Party, actions: GameActions): HTMLElement {
  /** То же на узком телефоне: строка наверху. */
  const strip = el('header', { className: 'strip' });
  const map = mapView((...tap) => card.pick(...tap), () => [strip, side.tools, ribbon.root, card.root]);
  const card = cellCard(party, { realm: (x, y) => realm(x, y), draft: (next) => show(actions.setDraft(next)), rest: (names) => show(actions.setResting(names)), sleep: (names) => show(actions.setAsleep(names)), mark: map.mark, focus: map.focus, home: map.home, menu: map.menu, hint: map.hint, waiting: (count) => ((idle = count), wait()), supply: (where) => (where === 'make' && economy.make(), open(where === 'make' ? 'Хозяйство' : 'Рынок')),
    hire: (key) => hire(key === 'ships' ? 'Флот' : 'Армия'),
    goTo: ({ where, good }) => {
      const name = where === 'make' ? 'Хозяйство' : 'Рынок';
      if (where === 'make') economy.make();
      open(name);
      if (name === 'Рынок') market.look(good);
      else requestAnimationFrame(() => spotlight(panes[name]!.root, good));
    } });
  const exits: ShellExits = { back: () => (play('page'), open('Карта')), report: () => review() };
  const toLand = (worker: string): void => (open('Карта'), card.call(worker));
  const openFood = (): void => void root.append(foodWindow(last, (next) => (show(actions.setDraft(next)), last)));
  const freight = haulScreen({ draft: (next) => show(actions.setDraft(next)), food: openFood }, exits);
  const economy = economyScreen(party, { draft: (next) => show(actions.setDraft(next)), market: () => open('Рынок'), land: toLand, food: openFood }, exits);
  const market = marketScreen(party, { draft: (next) => show(actions.setDraft(next)), haul: () => open('Перевозка') }, exits);
  const science = scienceScreen(party, { draft: (next) => show(actions.setDraft(next)), study: (next, draft) => show(actions.setStudy(next, draft)) }, exits);
  const countries = countriesScreen(party, { draft: (next) => show(actions.setDraft(next)) }, exits);
  /** «Нанять ›»: «Хозяйство», раздел «Найма». */
  const hire = (section: 'Армия' | 'Флот' | 'Отряды'): void => (tome.close(), economy.hire(section), open('Хозяйство'));
  const tome = bookSheet();
  const look = (x: number, y: number): void => (tome.close(), open('Карта'), card.look(x, y));
  const front = battleFront((province) => result.fight(last, province));
  const call = (kind: string): void => (tome.close(), open('Карта'), card.call(kind));
  const book = bookScreen(party, { draft: (next) => show(actions.setDraft(next)), look, hire, call }, [landsPage({ look, call })]);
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
  const panes: Readonly<Record<string, { root: HTMLElement; show(now: Party): void }>> = { Перевозка: freight, Хозяйство: economy, Рынок: market, Наука: science, Страны: countries };
  // Итог хода открывается сам после хода (`turnStart.ts`); строка итога ведёт на клетку или вкладку.
  const result = reportScreen({
    go(line) {
      open(line.cell ? 'Карта' : placeOf(line.tab));
      if (line.cell) card.look(line.cell.x, line.cell.y);
    },
    toStart: actions.toStart,
  });
  const menu = gameMenu({ toStart: actions.toStart, journal: actions.journal, resign: () => (show(actions.resign()), result.open(last)) });
  let last = party;
  let idle = 0;
  /** Итог поверх карты: два каркаса разом не открыты. */
  const review = (): void => (open('Карта'), result.open(last));
  // «Закончить ход» сперва открывает лист «Перед концом хода»: что упущено; ход кончает кнопка под ним. Нечего сказать нового — ход кончается сразу.
  // Пока ход считается, переворачиваются часы, а экран не нажимается: приказ, отданный между счётом и показом, лёг бы на уже прошедший ход.
  const thinking = (on: boolean): void => (ribbon.flip(on), void (root.inert = on));
  const finish = (told: Told): void => {
    open('Карта');
    thinking(true);
    const draft = (next: Draft): Party => (show(actions.setDraft(next)), last);
    const append = (node: HTMLElement): void => root.append(node);
    const fight = (rivals: readonly Order[]): void => {
      try {
        show(actions.endTurn(told, rivals));
      } finally {
        thinking(false);
      }
      turnStart(last, { front, result, look: card.look, draft, append });
    };
    // Мира просят и союз предлагают до боёв: согласие входит в этот же ход. Никто не просит — ход считается сразу.
    void unhurried(actions.rivals, TURN_LEAST).then((rivals) => {
      const asked = offerScreen(last, treatiesAsked(last, rivals), draft, () => (thinking(true), void unhurried(() => rivals, 0).then(fight)));
      if (!asked) return fight(rivals);
      thinking(false);
      append(asked);
    }).catch((error: unknown) => {
      thinking(false);
      throw error;
    });
  };
  const sheet = turnSheet();
  /** Рисунок на листе ведёт туда, где это исправляют. */
  const fix = (to: IdleSpot['to']): void => {
    if (to === 'yard') return hire('Флот');
    if (typeof to === 'string' && to !== 'capital') return open(to === 'holds' ? 'Перевозка' : placeOf(to));
    const at = to === 'capital' ? capital(last) : to;
    open('Карта');
    if (at) card.look(at.x, at.y);
  };
  const ribbon = menuRibbon((name) => (tab !== name && play(TAB_SOUND[name] ?? 'page'), open(name)), () => (play('page'), sheet.open(last, { waiters: card.waiters().map((w) => ({ ...w, go: () => (open('Карта'), w.go()) })), go: finish, fix })));
  /** Часы: сколько отрядов, полков и кораблей ждут приказа. */
  const wait = (): void => ribbon.turn(idle, endingOf(last) !== null);

  /** Вкладки, отставшие от партии: скрытая считается, только когда её открывают. */
  const stale = new Set<string>();
  let tab: Place = 'Карта';
  const refresh = (): void => {
    if (stale.delete(tab)) panes[tab]?.show(last);
  };
  const open = (to: Place): void => {
    tab = to;
    ribbon.mark(to === 'Карта' ? null : to);
    map.root.hidden = side.root.hidden = strip.hidden = to !== 'Карта';
    for (const [name, pane] of Object.entries(panes)) pane.root.hidden = name !== to;
    refresh();
  };

  function show(now: Party): void {
    const { game, me } = (last = now);
    const seen = seenOf(now);
    // Казна — за вычетом всего, что запланировано на этот ход.
    const { money, income } = purseOf(seen, now.draft, me);
    const [held, goal] = [provincesHeld(game.state.settings, politics(game), me), provincesToWin(game.board, game.state.settings)];
    const flag = `art/flags/${me}.svg`;
    const who = (): HTMLElement => {
      const node = button('', review, 'who');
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
    const sums = (): HTMLElement[] => [score(), sum('money', String(money).replace('-', '−'), income ? `казна: ${money}, продажи хода дадут ещё +${income}` : `казна: ${money}`, money < 0 ? 'owe' : '', income)];
    strip.replaceChildren(who(), ...sums());
    side.realm(powerName(me), flag, `${game.state.year} год · ход ${game.state.turn}`, sums());
    map.show(game, me, now.draft);
    map.mark({ battles: front.spots(now), hits: front.hits(now), landings: front.landings(now), moored: ownLandings(now) });
    card.show(now);
    tome.show(now);
    for (const name of Object.keys(panes)) stale.add(name);
    refresh();
  }

  const side = sidePanel({ mini: map.mini, card: card.root, zoom: map.zoom, home: () => {
    const at = capital(last);
    if (at) card.look(at.x, at.y);
    else map.home();
  }, report: review, menu: () => menu.open(last) });
  const root = el('main', { className: 'game' }, map.root, ...Object.values(panes).map((pane) => pane.root), side.root, strip, ribbon.root, result.root, tome.root, menu.root, sheet.root);
  watchHot(root);
  watchPress(root);
  onTechLink(root, (id) => (tome.close(), play('page'), open('Наука'), science.look(id)));
  fit(root, () => show(last));
  open('Карта');
  show(party);
  if (endingOf(party)) result.open(party);
  else {
    // Страницу закрыли, не ответив державам: спросить снова.
    const asked = offerScreen(party, offersAfter(party), (next) => (show(actions.setDraft(next)), last), () => {});
    if (asked) root.append(asked);
  }
  return root;
}
