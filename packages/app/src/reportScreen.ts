// Экран итога хода: открывается сам после «Закончить ход». Разворот книги: слева — ход, год и власть над Старым Светом,
// справа — события хода вкладками (`turnTabs.ts`), «Сводка» первой: отказы, казна, наука, разделы, события эпохи карточками (`reportSummary.ts`);
// в конце партии слева крупно — чем она кончилась. Строка боя открывает лист боя.
import { battleSheet } from './battleSheet.ts';
import { battleView } from './battleView.ts';
import { el, fill } from './dom.ts';
import type { ArtGroup } from './economyArt.ts';
import { figure } from './economyParts.ts';
import type { Ending } from './ending.ts';
import { seenOf } from './draft.ts';
import { icon } from './icons.ts';
import { politics, type Party } from './party.ts';
import { flagImg, signOf } from './signView.ts';
import { standingView } from './standingView.ts';
import { ledgerCard, mealsCard, starved, stockCard } from './ledgerView.ts';
import { battleArt, epochCards, purseCard, scienceCard } from './reportSummary.ts';
import { autoPlan } from './autoStudy.ts';
import { researchPlanOf } from './researchOrders.ts';
import { studiesOf, type Ahead } from './turnAhead.ts';
import { RANKS, report, type Line, type Report } from './turnReport.ts';
import type { Freight } from './freight.ts';
import { freightView } from './freightView.ts';
import { ITEM_PART, PARTS, type Section } from './turnParts.ts';
import { brief, tabBook, type Tab, type TabBook } from './turnTabs.ts';
import type { Coin } from './turnMoney.ts';
import type { RichesSum } from './riches.ts';
import { richesNumbers, richesView } from './richesView.ts';

export interface ReportActions {
  /** Строка ведёт на свою клетку или вкладку; экран итога перед этим закрывается. */
  go(line: Line): void;
  toStart(): void;
  /** Игрок прочёл итог и нажал «Дальше»: начинается ход. */
  done?(): void;
}

export interface ReportScreen {
  readonly root: HTMLElement;
  /** Показать итог последнего хода партии. */
  open(party: Party): void;
}

/** Что показать: заголовок, год, чей флаг, конец партии и строки. Без партии — для макета. */
export interface ReportView {
  readonly title: string;
  readonly year: number;
  readonly me: string;
  readonly ending: Ending | null;
  /** Чей флаг у конца: победитель, а при падении и присоединении — свой. */
  readonly endFlag: string;
  readonly lines: readonly Line[];
  /** Деньги хода: нет — таблички «Казна» нет. */
  readonly money?: Report['money'];
  /** Богатства хода: нет — раздела «Богатство» нет. */
  readonly riches?: RichesSum | null;
  /** Склад за ход и кто сколько съел: нет — карточек нет. */
  readonly ledger?: Report['ledger'];
  readonly food?: Report['food'];
  /** Номер нового хода: на него держатся планы. */
  readonly turn?: number;
  /** Наука плана с накопленным и сроком (`turnAhead.ts`). */
  readonly science?: readonly Ahead[];
}

/** Товары строки картинками с числом. */
const goodsOf = (goods: Readonly<Record<string, number>>): HTMLElement =>
  el('span', { className: 'goods' }, ...Object.entries(goods).filter(([, n]) => n > 0).map(([code, n]) => el('span', { className: 'amt' }, figure('goods', code), el('b', { textContent: String(n) }))));

/** «Открыта наука: Печатный станок» — сверху мелко что, ниже крупнее о чём; товары — картинками. Повтор имени раздела не пишется. */
function words(line: Line): HTMLElement {
  const cut = line.text.indexOf(': ');
  if (cut < 0) return el('span', { className: 'rsay' }, el('b', { textContent: line.text }));
  const [head, rest] = [line.text.slice(0, cut), line.text.slice(cut + 2)];
  return el('span', { className: 'rsay' }, head !== RANKS[line.rank] && el('small', { textContent: head }), line.goods ? (line.from ? el('span', { className: 'craft' }, goodsOf(line.from), el('i', { textContent: '→' }), goodsOf(line.goods)) : goodsOf(line.goods)) : el('b', { textContent: rest[0]!.toUpperCase() + rest.slice(1) }));
}

/** Шапка листа: флаг, ход и год — или конец партии крупно: «Ваша держава пала» и ниже остальное. */
function head({ title, year, me, ending, endFlag }: ReportView): HTMLElement {
  const crest = el('i', { className: 'crest' });
  if (!ending) return el('div', { className: 'title' }, flagImg(me), el('h2', {}, el('span', { textContent: title }), el('small', { textContent: `${year} год` })), crest);
  const cut = ending.text.search(/[!:.]/);
  const said = ending.text.slice(0, cut + (ending.text[cut] === '!' ? 1 : 0));
  const after = ending.text.slice(cut + 1).trim();
  return el('div', { className: `end ${ending.kind}` }, el('span', { className: 'framed' }, flagImg(endFlag)), el('h2', { textContent: said }), after && el('p', { textContent: after[0]!.toUpperCase() + after.slice(1) }), crest);
}

/** Числа раздела для сводки: строк, деньги статей раздела и до четырёх товаров. */
function numbers(id: Section, own: readonly Line[], money: ReportView['money']): HTMLElement[] {
  const coins = (list: readonly Coin[] = []): number => list.filter((c) => ITEM_PART[c.key] === id).reduce((sum, c) => sum + c.n, 0);
  const net = coins(money?.got) - coins(money?.spent);
  const goods: Record<string, number> = {};
  for (const line of own) if (!line.bad) for (const [good, n] of Object.entries(line.goods ?? {})) goods[good] = (goods[good] ?? 0) + n;
  return [
    el('b', { className: 'tcount', textContent: String(own.length) }),
    net ? el('span', { className: `amt${net < 0 ? ' minus' : ''}` }, icon('money'), el('b', { textContent: `${net > 0 ? '+' : '−'}${Math.abs(net)}` })) : null,
    ...Object.entries(goods).slice(0, 4).map(([good, n]) => el('span', { className: 'amt' }, figure('goods', good), el('b', { textContent: String(n) }))),
  ].filter((x): x is HTMLElement => !!x);
}

/** Разделы, что в сводке уже сказаны «Складом за ход»: своей строки у них нет. */
const IN_LEDGER: ReadonlySet<Section> = new Set(['production', 'market', 'haul']);

/** Всё, что выработано, но не доехало. */
function lostOf(freight: Freight | null): Record<string, number> {
  const all: Record<string, number> = {};
  for (const { goods } of freight?.lost ?? []) for (const [good, n] of Object.entries(goods)) all[good] = (all[good] ?? 0) + n;
  return all;
}

/** Левая и правая страницы и кнопки. Справа — вкладки: «Сводка» (казна, плохое, строка на раздел) и разделы. `aside` — что ещё на левой. */
export function reportView(view: ReportView, go: (line: Line) => void, buttons: readonly HTMLElement[], aside: HTMLElement | null = null, freight: Freight | null = null, look: (cell: { x: number; y: number }) => void = () => {}, art: (line: Line) => HTMLElement | null = () => null): HTMLElement[] {
  let shown = 0;
  const row = (line: Line): HTMLElement => {
    const leads = !!(line.cell || line.tab || line.battle);
    const item = el(leads ? 'button' : 'div', { className: `line${line.bad ? ' hurt' : ''}${leads ? ' leads' : ''}`, title: line.text },
      el('span', { className: 'sig' }, signOf(line.sign) ?? el('i', { className: 'dot' }), line.foe && !line.sign?.startsWith('flag:') ? el('i', { className: 'foe' }, flagImg(line.foe)) : null), words(line), line.coin ? el('span', { className: `lcoin${line.coin < 0 ? ' minus' : ''}` }, icon('money'), el('b', { textContent: `${line.coin < 0 ? '−' : '+'}${Math.abs(line.coin).toLocaleString('ru-RU')}` })) : null, leads && el('span', { className: 'to', textContent: '›' }));
    if (leads) item.onclick = () => go(line);
    item.style.setProperty('--i', String(shown++));
    return item;
  };
  const of = (id: Section): Line[] => view.lines.filter((line) => (line.part ?? 'countries') === id);
  let book: TabBook | undefined;
  const foes = view.lines.filter((line) => line.foe);
  const bad = view.lines.filter((line) => line.bad && !line.foe);
  const summary = (): (HTMLElement | null)[] => {
    shown = 0;
    const { riches } = view;
    const briefs = PARTS.flatMap(({ id }) => (id === 'riches' && riches ? [brief(id, richesNumbers(riches), riches.lostMoney > 0, () => book?.open(id))] : id === 'summary' || !of(id).length || (view.ledger?.rows.length && IN_LEDGER.has(id)) ? [] : [brief(id, numbers(id, of(id), view.money), of(id).some((l) => l.bad), () => book?.open(id))]));
    const money = view.money && purseCard(view.money, view.turn ?? 0, (key) => (of(ITEM_PART[key] ?? 'production').length ? book?.open(ITEM_PART[key] ?? 'production') : undefined));
    return [
      foes.length ? el('section', { className: 'part first against' }, el('h3', { textContent: 'Против вас' }), ...foes.map(row)) : null,
      bad.length ? el('section', { className: 'part first' }, el('h3', { textContent: 'Не вышло' }), ...bad.map(row)) : null,
      money ?? null,
      view.ledger ? stockCard(view.ledger, () => book?.open('production')) : null,
      view.food && starved(view.food) ? mealsCard(view.food) : null,
      scienceCard(view.science ?? [], () => go({ rank: 2, text: '', tab: 'Наука' })),
      briefs.length ? el('div', { className: 'tbriefs' }, ...briefs) : view.ledger?.rows.length ? null : el('p', { className: 'calm', textContent: 'Ничего заметного не случилось.' }),
      epochCards(view.lines.filter((l) => !l.foe), art, go),
    ];
  };
  const tabs = PARTS.map(({ id }): Tab => {
    if (id === 'summary') return { id, count: 0, bad: false, body: summary };
    if (id === 'riches') return { id, count: view.riches?.rows.length ?? 0, bad: (view.riches?.lostMoney ?? 0) > 0, body: () => (view.riches ? [richesView(view.riches, false)] : []) };
    const own = of(id);
    const body = (): HTMLElement[] => (shown = 0, id === 'haul' && freight ? freightView(freight, false, look) : [el('section', { className: 'part' }, ...own.map(row))]);
    if (id === 'production') {
      const [stock, meals] = [view.ledger ? ledgerCard(view.ledger, (part) => (of(part).length ? () => book?.open(part) : null), lostOf(freight)) : null, view.food ? mealsCard(view.food) : null];
      return { id, count: own.length, bad: own.some((l) => l.bad), always: !!(stock || meals), body: () => [stock, meals, ...body()] };
    }
    return { id, count: own.length, bad: own.some((l) => l.bad), body };
  });
  book = tabBook(tabs);
  return [
    el('div', { className: 'left' }, head(view), aside),
    el('div', { className: 'right' }, book.root),
    el('div', { className: 'leave' }, ...buttons),
  ];
}

export function reportScreen(actions: ReportActions): ReportScreen {
  const root = el('section', { className: 'eco book report', hidden: true });
  const close = (): void => void (root.hidden = true);
  const act = (text: string, go: () => void, main = false): HTMLButtonElement => el('button', { type: 'button', className: main ? 'begin main' : 'begin', textContent: text, onclick: go });

  return {
    root,
    open(party) {
      const { ending, lines, money, freight, riches, ledger, food } = report(party);
      const { turn, year } = party.game.state;
      const view: ReportView = {
        title: turn > 1 ? `Итог хода ${turn - 1}` : 'Первый ход',
        year,
        me: party.me,
        ending,
        endFlag: ending?.kind === 'lost' || ending?.kind === 'won' ? (politics(party.game).winner ?? party.me) : party.me,
        lines,
        money,
        riches,
        ledger,
        food,
        turn,
        science: studiesOf(seenOf(party), party.me, researchPlanOf(seenOf(party), party.study.auto ? autoPlan(party).draft : party.draft, party.me)),
      };
      // Из партии выходят дверью меню на карте, не отсюда.
      const buttons = ending
        ? [act('Новая партия', actions.toStart, true), act('Посмотреть карту', close)]
        : [act('Дальше', () => (close(), actions.done?.()), true)];
      const leave = (line: Line): void => (close(), actions.go(line));
      /** Строка боя открывает лист боя поверх итога; с листа — на клетку области. */
      const go = (line: Line): void => {
        if (!line.battle) return leave(line);
        const sheet = battleSheet(battleView(party, line.battle), () => sheet.remove(), line.cell ? () => (sheet.remove(), leave(line)) : null);
        root.append(sheet);
      };
      fill(root, ...reportView(view, go, buttons, standingView(party, seenOf(party)), freight, (cell) => leave({ rank: 3, text: '', cell }), (line) => (line.battle ? battleArt(battleView(party, line.battle)) : null)));
      root.hidden = false;
      root.scrollTop = 0;
    },
  };
}
