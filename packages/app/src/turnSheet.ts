// Лист «Конец хода»: перед ходом — что будет, вкладками игры (`turnTabs.ts`). «Сводка» — казна, что простаивает и предложения держав,
// четыре дела карточками (`turnSummary.ts`); во вкладке — приказы с ценой, склад, груз по портам; внизу две кнопки.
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
import { lostCount } from './freight.ts';
import { freightView } from './freightView.ts';
import { PARTS, type Section } from './turnParts.ts';
import { richesView } from './richesView.ts';
import { tabBook, type Tab, type TabBook } from './turnTabs.ts';
import { autoPlan } from './autoStudy.ts';
import { signIcon } from './mapSigns.ts';
import { researchPlanOf } from './researchOrders.ts';
import { aheadOf } from './turnAhead.ts';
import { stockFlow } from './turnStock.ts';
import { idleSpots, type IdleSpot } from './idleSpots.ts';
import { answered, offersTo } from './offers.ts';
import { stockTiles, summaryCards } from './turnSummary.ts';
import type { Waiter } from './waitList.ts';

type Cell = { readonly x: number; readonly y: number };
import { word } from './words.ts';

/** Что умеет лист: `go` — закончить ход, `wait` — к ждущим на карту, `look` — на клетку, `fix` — туда, где простой исправляют, `draft` — записать ответ державе, `holds` — окно «Трюмы», после правки зовёт `after` с новой партией. */
export interface SheetActions {
  readonly waiters: readonly Waiter[];
  go(): void;
  wait(): void;
  look(cell: Cell): void;
  fix(to: Exclude<IdleSpot['to'], 'holds'>): void;
  draft(next: Party['draft']): Party;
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
      const flow = stockFlow(seen, party.me, plan);
      const ahead = aheadOf(seen, party.draft, party.me, researchPlanOf(seen, draft, party.me));
      const openHolds = (): void => act.holds(party, (next) => this.open(next, act));
      const summary = (): (HTMLElement | null)[] => summaryCards({ plan, flow, ahead, waiters, idle: idleSpots({ ...party, draft }, ahead), offers: offersTo(party) }, {
        jump, look: toCell, wait: () => (close(), act.wait()),
        fix: (to) => (to === 'holds' ? openHolds() : (close(), act.fix(to))),
        answer: (offer) => this.open(act.draft(answered(party.draft, party.me, offer, !offer.taken)), act),
      });
      const tabs: Tab[] = PARTS.map(({ id }): Tab => {
        if (id === 'summary') return { id, count: 0, bad: false, body: summary };
        if (id === 'riches') return { id, count: plan.riches?.rows.length ?? 0, bad: (plan.riches?.lostMoney ?? 0) > 0, body: () => (plan.riches ? [richesView(plan.riches, true)] : []) };
        if (id === 'haul') return { id, count: freight.ports.length + freight.lost.length + Number(Object.values(freight.land).some(Boolean)), bad: lost > 0, always: true, body: () => freightView(freight, true, toCell, transport(party, () => act.holds(party, (next) => ((keep = 'haul'), this.open(next, act))))) };
        const part = parts.get(id);
        return { id, count: part?.rows.length ?? 0, bad: false, always: id === 'production' && !!stockTiles(flow), body: () => [el('div', { className: 'prows' }, ...(part?.rows ?? []).map((r) => row(r, toCell))), id === 'production' ? stockTiles(flow) : null] };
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
