// Лист «Конец хода»: перед ходом — что будет, вкладками (`turnTabs.ts`). «Сводка» — казна, склад, что будет и когда, ждущие лицами (`turnSummary.ts`) и что пропадёт;
// во вкладке раздела — приказы с ценой, в «Перевозке» — груз по портам; внизу две кнопки.
import { el, fill } from './dom.ts';
import { figure } from './economyParts.ts';
import { artUrl } from './economyArt.ts';
import { seenOf } from './draft.ts';
import { holdSplitOf } from './holdSplit.ts';
import { holdsCaption } from './holdsWindow.ts';
import { icon } from './icons.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { flagImg, signOf } from './signView.ts';
import { turnPlan, type PlanRow, type Stuff, type TurnPlan } from './turnPlan.ts';
import { WHY, lostCount } from './freight.ts';
import { freightView, wares } from './freightView.ts';
import { PARTS, type Section } from './turnParts.ts';
import { richesView } from './richesView.ts';
import { tabBook, type Tab, type TabBook } from './turnTabs.ts';
import { autoPlan } from './autoStudy.ts';
import { signIcon } from './mapSigns.ts';
import { researchPlanOf } from './researchOrders.ts';
import { aheadOf } from './turnAhead.ts';
import { stockFlow } from './turnStock.ts';
import { summaryCards } from './turnSummary.ts';
import type { Waiter } from './waitList.ts';

type Cell = { readonly x: number; readonly y: number };
import { word } from './words.ts';

/** Что умеет лист: `go` — закончить ход, `wait` — к ждущим на карту, `look` — на клетку, `tab` — во вкладку игры, `holds` — окно «Трюмы», после правки зовёт `after` с новой партией. */
export interface SheetActions {
  readonly waiters: readonly Waiter[];
  go(): void;
  wait(): void;
  look(cell: Cell): void;
  tab(name: string): void;
  holds(now: Party, after: (next: Party) => void): void;
}

export interface TurnSheet {
  readonly root: HTMLElement;
  open(party: Party, act: SheetActions): void;
  close(): void;
}

const sum = (n: number): string => n.toLocaleString('ru-RU');

/** Товар, рабочий или деньги картинкой с числом; `plus` — появится, иначе уйдёт. */
function chip(code: string, n: number, plus: boolean): HTMLElement {
  const name = code === 'money' ? 'деньги' : word('good', word('worker', code));
  const picture = code === 'money' ? icon('money') : artUrl('workers', code) ? figure('workers', code) : figure('goods', code);
  return el('span', { className: `pchip${plus ? ' plus' : ''}${code === 'money' ? ' cash' : ''}`, title: `${name}: ${plus ? '+' : '−'}${n}` }, picture, el('b', { textContent: `${plus ? '+' : ''}${sum(n)}` }));
}
/** Деньги первыми: на них смотрят прежде всего. */
const chips = (stuff: Stuff | undefined, plus: boolean): HTMLElement[] =>
  Object.entries(stuff ?? {}).filter(([, n]) => n).sort(([a], [b]) => Number(b === 'money') - Number(a === 'money')).map(([code, n]) => chip(code, n!, plus));

/** Строка приказа; с клеткой — кнопка, ведёт на карту. */
function row({ sign, text, cost, gain, cell, work }: PlanRow, look: (cell: Cell) => void): HTMLElement {
  const badge = work ? el('span', { className: 'awork' }) : null;
  if (badge) badge.innerHTML = signIcon(work!);
  const item = el(cell ? 'button' : 'div', { className: `plrow${cell ? ' leads' : ''}` }, el('i', { className: 'psig' }, signOf(sign), badge), el('span', { className: 'ptext', textContent: text }),
    el('span', { className: 'pcost' }, ...chips(cost, false), gain ? el('span', { className: 'arrow', textContent: '→' }) : null, ...chips(gain, true)));
  if (cell) item.onclick = () => look(cell);
  return item;
}

/** Что уйдёт со склада и что появится — внизу «Производства». */
const store = (plan: TurnPlan): HTMLElement | null =>
  Object.keys(plan.goods).length || Object.keys(plan.made).length
    ? el('div', { className: 'pstore' },
      Object.keys(plan.goods).length > 0 && el('div', {}, el('small', { textContent: 'Со склада уйдёт' }), el('span', { className: 'pcost' }, ...chips(plan.goods, false))),
      Object.keys(plan.made).length > 0 && el('div', {}, el('small', { textContent: 'Появится' }), el('span', { className: 'pcost' }, ...chips(plan.made, true))))
    : null;

/** Строка трюмов над грузом «Перевозки»: чем заняты трюмы дома; касание открывает их деление. */
function transport(party: Party, open: () => void): HTMLElement {
  const split = holdSplitOf(seenOf(party), party.draft, party.me);
  const lost = split.rows.reduce((sum, r) => sum + r.waiting - r.loaded, 0);
  const said = `${holdsCaption(split)}; рынку ${split.market}${lost ? `; не вывезут ${lost}` : ''}`;
  return el('button', { type: 'button', className: 'plrow holdsrow', title: `${said}. Коснитесь, чтобы поделить трюмы`, onclick: open },
    el('i', { className: 'psig' }, icon('ship:merchant')), el('span', { className: 'ptext', textContent: `Трюмы: ${holdsCaption(split)}` }),
    el('span', { className: 'pcost' }, el('span', { className: 'pchip', title: `рынку: ${split.market}` }, icon('Рынок'), el('b', { textContent: String(split.market) })),
      lost > 0 && el('span', { className: 'pchip lostchip', title: `не вывезут: ${lost}` }, el('b', { textContent: `−${lost}` }))));
}

export function turnSheet(): TurnSheet {
  const sheet = el('div', { className: 'sheet', role: 'dialog', ariaModal: 'true', ariaLabel: 'Конец хода' });
  const root = el('section', { className: 'endturn', hidden: true }, sheet);
  const close = (): void => void (root.hidden = true);
  root.onclick = (event) => event.target === root && close();
  root.onkeydown = (event) => event.key === 'Escape' && close();
  /** Вкладка, на которую вернуться после окна «Трюмы». */
  let keep: Section | null = null;

  return {
    root,
    close,
    open(party, act) {
      const plan = turnPlan(party);
      const { freight } = plan;
      const { year, turn } = party.game.state;
      const seen = seenOf(party);
      const back = el('button', { type: 'button', className: 'begin', textContent: 'Вернуться', onclick: close });
      const end = el('button', { type: 'button', className: 'begin main', onclick: () => (close(), act.go()) }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('span', { textContent: 'Закончить ход' }));
      const toCell = (cell: Cell): void => (close(), act.look(cell));
      const lost = lostCount(freight);
      let book: TabBook | undefined;
      const jump = (id: Section): void => book?.open(id);
      const parts = new Map(plan.parts.map((p) => [p.id, p]));
      const draft = party.study.auto ? autoPlan(party).draft : party.draft;
      const waiters = act.waiters.map((w) => ({ ...w, go: () => (close(), w.go()) }));
      const summary = (): (HTMLElement | null)[] => [
        ...summaryCards(plan, stockFlow(seen, party.me, plan), aheadOf(seen, party.draft, party.me, researchPlanOf(seen, draft, party.me)), waiters,
          { jump, look: toCell, tab: (name) => (close(), act.tab(name)), wait: () => (close(), act.wait()) }),
        ...freight.lost.map((l) => el('button', { type: 'button', className: 'pbad', onclick: () => jump('haul') }, icon('ship:merchant'), el('span', { textContent: `Пропадёт: ${WHY[l.why]}` }), wares(l.goods, true))),
        plan.parts.length ? null : el('p', { className: 'calm', textContent: 'Приказов на этот ход нет.' }),
      ];
      const tabs: Tab[] = PARTS.map(({ id }): Tab => {
        if (id === 'summary') return { id, count: 0, bad: false, body: summary };
        if (id === 'riches') return { id, count: plan.riches?.rows.length ?? 0, bad: (plan.riches?.lostMoney ?? 0) > 0, body: () => (plan.riches ? [richesView(plan.riches, true)] : []) };
        if (id === 'haul') return { id, count: freight.ports.length + freight.lost.length + Number(Object.values(freight.land).some(Boolean)), bad: lost > 0, always: true, body: () => freightView(freight, true, toCell, transport(party, () => act.holds(party, (next) => ((keep = 'haul'), this.open(next, act))))) };
        const part = parts.get(id);
        return { id, count: part?.rows.length ?? 0, bad: false, body: () => [el('div', { className: 'prows' }, ...(part?.rows ?? []).map((r) => row(r, toCell))), id === 'production' ? store(plan) : null] };
      });
      book = tabBook(tabs);
      if (keep) book.open(keep);
      keep = null;
      fill(sheet,
        el('div', { className: 'phead' }, flagImg(party.me), el('h2', {}, el('span', { textContent: 'Конец хода' }), el('small', { textContent: `${powerName(party.me)} · ${year} год · ход ${turn}` }))),
        book.root,
        el('div', { className: 'pgo' }, back, end));
      root.hidden = false;
      end.focus();
    },
  };
}
