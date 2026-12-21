// Лист «Конец хода»: перед ходом — что будет, вкладками (`turnTabs.ts`). «Сводка» — казна, ждущие приказа, плохое и строка на раздел;
// во вкладке раздела — приказы с ценой, в «Перевозке» — груз по портам; внизу две кнопки.
import { el, fill } from './dom.ts';
import { figure } from './economyParts.ts';
import { artUrl } from './economyArt.ts';
import { seenOf } from './draft.ts';
import { holdSplitOf } from './holdSplit.ts';
import { holdsCaption } from './holdsWindow.ts';
import { icon } from './icons.ts';
import { ledger } from './moneyView.ts';
import { powerName } from './names.ts';
import type { Party } from './party.ts';
import { flagImg, signOf } from './signView.ts';
import { turnPlan, type PlanPart, type PlanRow, type Stuff, type TurnPlan } from './turnPlan.ts';
import { WHY, lostCount, waterCount } from './freight.ts';
import { freightView, wares } from './freightView.ts';
import { PARTS, type Section } from './turnParts.ts';
import { richesNumbers, richesView } from './richesView.ts';
import { brief, tabBook, type Tab, type TabBook } from './turnTabs.ts';

type Cell = { readonly x: number; readonly y: number };
import { word } from './words.ts';

export interface TurnSheet {
  readonly root: HTMLElement;
  /** `idle` — сколько ждут приказа; `go` — закончить ход, `wait` — к тем, кто ждёт; `holds` — окно «Трюмы», после правки зовёт `after` с новой партией. */
  open(party: Party, idle: number, go: () => void, wait: () => void, look: (cell: Cell) => void, holds: (now: Party, after: (next: Party) => void) => void): void;
  close(): void;
}

const sum = (n: number): string => n.toLocaleString('ru-RU');

/** Товар, рабочий или деньги картинкой с числом; `plus` — появится, иначе уйдёт. */
function chip(code: string, n: number, plus: boolean): HTMLElement {
  const name = code === 'money' ? 'деньги' : word('good', word('worker', code));
  const picture = code === 'money' ? icon('money') : artUrl('workers', code) ? figure('workers', code) : figure('goods', code);
  return el('span', { className: `chip${plus ? ' plus' : ''}${code === 'money' ? ' cash' : ''}`, title: `${name}: ${plus ? '+' : '−'}${n}` }, picture, el('b', { textContent: `${plus ? '+' : ''}${sum(n)}` }));
}
/** Деньги первыми: на них смотрят прежде всего. */
const chips = (stuff: Stuff | undefined, plus: boolean): HTMLElement[] =>
  Object.entries(stuff ?? {}).filter(([, n]) => n).sort(([a], [b]) => Number(b === 'money') - Number(a === 'money')).map(([code, n]) => chip(code, n!, plus));

/** Строка приказа; с клеткой — кнопка, ведёт на карту. */
function row({ sign, text, cost, gain, cell }: PlanRow, look: (cell: Cell) => void): HTMLElement {
  const item = el(cell ? 'button' : 'div', { className: `prow${cell ? ' leads' : ''}` }, el('i', { className: 'psig' }, signOf(sign)), el('span', { className: 'ptext', textContent: text }),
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

/** Деньги со знаком: в сводке видно, ушли они или пришли. */
const signed = (n: number): HTMLElement =>
  el('span', { className: `chip cash${n > 0 ? ' plus' : ''}` }, icon('money'), el('b', { textContent: `${n > 0 ? '+' : '−'}${sum(Math.abs(n))}` }));

/** Числа раздела для сводки: строк, деньги и до четырёх изделий. */
function numbers({ rows }: PlanPart): HTMLElement[] {
  const money = rows.reduce((sum, r) => sum + (r.gain?.money ?? 0) - (r.cost.money ?? 0), 0);
  const made = Object.entries(rows.reduce<Record<string, number>>((all, r) => {
    for (const [code, n] of Object.entries(r.gain ?? {})) if (code !== 'money' && n) all[code] = (all[code] ?? 0) + n;
    return all;
  }, {})).slice(0, 4);
  return [el('b', { className: 'tcount', textContent: String(rows.length) }), money ? signed(money) : null, ...made.map(([code, n]) => chip(code, n, true))].filter((x): x is HTMLElement => !!x);
}

/** Строка трюмов над грузом «Перевозки»: чем заняты трюмы дома; касание открывает их деление. */
function transport(party: Party, open: () => void): HTMLElement {
  const split = holdSplitOf(seenOf(party), party.draft, party.me);
  const lost = split.rows.reduce((sum, r) => sum + r.waiting - r.loaded, 0);
  const said = `${holdsCaption(split)}; рынку ${split.market}${lost ? `; не вывезут ${lost}` : ''}`;
  return el('button', { type: 'button', className: 'prow holdsrow', title: `${said}. Коснитесь, чтобы поделить трюмы`, onclick: open },
    el('i', { className: 'psig' }, icon('ship:merchant')), el('span', { className: 'ptext', textContent: `Трюмы: ${holdsCaption(split)}` }),
    el('span', { className: 'pcost' }, el('span', { className: 'chip', title: `рынку: ${split.market}` }, icon('Рынок'), el('b', { textContent: String(split.market) })),
      lost > 0 && el('span', { className: 'chip lostchip', title: `не вывезут: ${lost}` }, el('b', { textContent: `−${lost}` }))));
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
    open(party, idle, go, wait, look, holds) {
      const plan = turnPlan(party);
      const { freight } = plan;
      const { year, turn } = party.game.state;
      const back = el('button', { type: 'button', className: 'begin', textContent: 'Вернуться', onclick: close });
      const end = el('button', { type: 'button', className: 'begin main', onclick: () => (close(), go()) }, el('img', { src: 'art/frame/turn.svg', alt: '' }), el('span', { textContent: 'Закончить ход' }));
      const toCell = (cell: Cell): void => (close(), look(cell));
      const lost = lostCount(freight);
      let book: TabBook | undefined;
      const jump = (id: Section) => (): void => book?.open(id);
      const parts = new Map(plan.parts.map((p) => [p.id, p]));
      const summary = (): (HTMLElement | null)[] => [
        ledger(plan.spent, plan.got, { text: plan.spent.length || plan.got.length ? 'Останется в казне' : 'В казне, трат нет', n: plan.after, about: plan.about }),
        idle > 0 ? el('button', { type: 'button', className: 'pidle', onclick: () => (close(), wait()) }, icon('work'), el('span', { textContent: `Ждут приказа: ${idle}` }), el('b', { textContent: 'К ним ›' })) : null,
        ...freight.lost.map((l) => el('button', { type: 'button', className: 'pbad', onclick: jump('haul') }, icon('ship:merchant'), el('span', { textContent: `Пропадёт: ${WHY[l.why]}` }), wares(l.goods, true))),
        el('div', { className: 'tbriefs' },
          plan.riches ? brief('riches', richesNumbers(plan.riches), plan.riches.lostMoney > 0, jump('riches')) : null,
          ...plan.parts.map((p) => brief(p.id, numbers(p), false, jump(p.id))),
          waterCount(freight) + lost > 0 ? brief('haul', [el('b', { className: 'tcount', textContent: `${freight.used}/${freight.holds}` }), lost ? el('b', { className: 'tlost', textContent: `−${lost}` }) : null], lost > 0, jump('haul')) : null),
        plan.parts.length ? null : el('p', { className: 'calm', textContent: 'Приказов на этот ход нет.' }),
      ];
      const tabs: Tab[] = PARTS.map(({ id }): Tab => {
        if (id === 'summary') return { id, count: 0, bad: false, body: summary };
        if (id === 'riches') return { id, count: plan.riches?.rows.length ?? 0, bad: (plan.riches?.lostMoney ?? 0) > 0, body: () => (plan.riches ? [richesView(plan.riches, true)] : []) };
        if (id === 'haul') return { id, count: freight.ports.length + freight.lost.length, bad: lost > 0, body: () => freightView(freight, true, toCell, transport(party, () => holds(party, (next) => ((keep = 'haul'), this.open(next, idle, go, wait, look, holds))))) };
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
