// «Сводка» листа «Конец хода»: ждущие приказа лицами и три карточки — казна по статьям, склад было → станет и что будет и когда.
import { el } from './dom.ts';
import { artUrl } from './economyArt.ts';
import { figure, titled } from './economyParts.ts';
import { wares } from './freightView.ts';
import { icon } from './icons.ts';
import { signIcon } from './mapSigns.ts';
import { signOf } from './signView.ts';
import type { Ahead } from './turnAhead.ts';
import type { Coin } from './turnMoney.ts';
import { ITEM_PART, type Section } from './turnParts.ts';
import type { TurnPlan } from './turnPlan.ts';
import type { Flow, StockFlow } from './turnStock.ts';
import type { Waiter } from './waitList.ts';
import { word } from './words.ts';

type Cell = { readonly x: number; readonly y: number };
const sum = (n: number): string => n.toLocaleString('ru-RU');
const card = (cls: string, pic: HTMLElement | null, title: string, ...body: (HTMLElement | null | false)[]): HTMLElement =>
  el('section', { className: `scard ${cls}` }, el('h4', {}, el('i', {}, pic), el('span', { textContent: title })), ...body.filter((x): x is HTMLElement => !!x));

/** Что за статьёй: товары рынка, науки, приказы — коротко, три первых. */
function detail(plan: TurnPlan, key: string): string {
  const rows = plan.parts.flatMap((p) => p.rows).filter((r) => r.item === key && (r.cost.money || r.gain?.money));
  const said = rows.map((r) => (key === 'trade' || key === 'sales' ? `${word('good', r.sign)} ${r.cost.money ?? r.gain?.money}` : r.text));
  return said.slice(0, 3).join(' · ') + (said.length > 3 ? ` · ещё ${said.length - 3}` : '');
}

/** Казна: было → ≈ станет, статья — полоса, что за ней и сумма; касание открывает её вкладку. */
function money(plan: TurnPlan, jump: (id: Section) => void): HTMLElement {
  const coins: [Coin, number][] = [...plan.spent.map((c): [Coin, number] => [c, -c.n]), ...plan.got.map((c): [Coin, number] => [c, c.n])];
  const most = Math.max(1, ...coins.map(([, n]) => Math.abs(n)));
  const rows = coins.map(([c, n]) => {
    const bar = el('i');
    bar.style.width = `${Math.max(4, (Math.abs(n) * 100) / most)}%`;
    const what = c.key === 'riches' ? '' : detail(plan, c.key);
    return el('button', { type: 'button', className: `mrow ${n < 0 ? 'out' : 'in'}`, title: `${c.text}: ${n < 0 ? '−' : '+'}${sum(Math.abs(n))}`, onclick: () => jump(ITEM_PART[c.key] ?? 'production') },
      el('i', { className: 'msig' }, signOf(c.sign)), el('span', { className: 'mname', textContent: c.text }),
      el('span', { className: 'mline' }, el('span', {}, bar), what && el('small', { textContent: what })),
      el('b', { textContent: `${n < 0 ? '−' : '+'}${sum(Math.abs(n))}` }));
  });
  return card('smoney', icon('money'), 'Казна',
    el('div', { className: `mnow${plan.after < 0 ? ' owe' : ''}` }, el('span', { textContent: sum(plan.now) }), el('em', { textContent: '→' }), el('b', { textContent: `${plan.about ? '≈ ' : ''}${sum(plan.after)}` })),
    rows.length ? el('div', { className: 'mrows' }, ...rows) : el('p', { className: 'calm', textContent: 'Трат нет' }),
    plan.about && el('p', { className: 'mabout' }, el('b', { textContent: '≈' }), el('span', { textContent: 'Рынок — по нынешним ценам. Не найдётся продавца или покупателя — сделки не будет, деньги и товар останутся.' })));
}

const picture = (code: string): HTMLElement => (artUrl('workers', code) ? figure('workers', code) : figure('goods', code));
/** Товар плиткой: картинка, имя, было → станет и за что. */
function tile({ code, net, was, will, why, about }: Flow): HTMLElement {
  const name = word('good', word('worker', code));
  const side = net < 0 ? 'out' : net > 0 ? 'in' : 'even';
  const count = was === undefined ? el('b', { textContent: `${net > 0 ? '+' : net < 0 ? '−' : ''}${Math.abs(net)}` }) : el('span', { className: 'swas' }, `${was} → `, el('b', { textContent: `${about ? '≈ ' : ''}${will}` }));
  return el('span', { className: `stile ${side}`, title: `${titled(name)}: ${why.join(', ')}` }, picture(code), el('span', { className: 'sname', textContent: titled(name) }), count, el('small', { textContent: why.join(' · ') }));
}

const group = (title: string, flows: readonly Flow[]): HTMLElement[] =>
  flows.length ? [el('small', { className: 'shead', textContent: title }), el('div', { className: 'stiles' }, ...flows.map(tile))] : [];

/** Склад: что уйдёт, что придёт и что привезут; строка «привезут» открывает «Перевозку». */
function stock(flow: StockFlow, jump: (id: Section) => void): HTMLElement {
  const haul = Object.values(flow.haul).some(Boolean);
  return card('sstock', figure('goods', 'lumber'), 'Склад за ход',
 ...group('Уйдёт', flow.out), ...group('Придёт', flow.in), ...group('Уйдёт и придёт', flow.through),
    !flow.out.length && !flow.in.length && !flow.through.length && el('p', { className: 'calm', textContent: 'Приказы склад не трогают' }),
    el('button', { type: 'button', className: 'shaul', onclick: () => jump('haul') }, icon('ship:merchant'), el('span', { textContent: haul ? 'привезут:' : 'с клеток ничего не привезут' }), haul && wares(flow.haul), el('em', { textContent: '›' })));
}

/** Что будет и когда: стройки, науки, мастерские; касание — на клетку или во вкладку игры. */
function ahead(rows: readonly Ahead[], look: (cell: Cell) => void, tab: (name: string) => void): HTMLElement {
  const item = (a: Ahead): HTMLElement => {
    const bar = !a.bar ? null : el('span', { className: 'abar' }, el('span', {}, ...[a.bar.was, a.bar.will].map((n, i) => {
      const fill = el('i', { className: i ? 'will' : 'was' });
      fill.style.width = `${(n * 100) / a.bar!.of}%`;
      return fill;
    })), el('b', { textContent: `${a.bar.was} → ${a.bar.will} / ${a.bar.of}` }));
    const work = a.work ? el('span', { className: 'awork' }) : null;
    if (work) work.innerHTML = signIcon(a.work!);
    return el('button', { type: 'button', className: `arow${a.idle ? ' idle' : ''}`, onclick: () => (a.cell ? look(a.cell) : tab(a.tab ?? 'Хозяйство')) },
      el('i', { className: 'asig' }, signOf(a.sign), work), el('span', { className: 'atext' }, el('b', { textContent: a.title }), bar, el('small', { textContent: a.note })), el('em', { textContent: '›' }));
  };
  return card('sahead', icon('Наука'), 'Что будет и когда', rows.length ? el('div', { className: 'arows' }, ...rows.map(item)) : el('p', { className: 'calm', textContent: 'Ничего не строится и не изучается' }));
}

/** Ждущие приказа лицами; касание — к нему на карте. Больше шести — «ещё n», к первому из них. */
function waiting(waiters: readonly Waiter[], all: () => void): HTMLElement | null {
  if (!waiters.length) return null;
  const total = waiters.reduce((s, w) => s + w.count, 0);
  const faces = waiters.slice(0, 6).map((w) => el('button', { type: 'button', className: 'wface', title: `${titled(w.name)} — к нему на карте`, onclick: () => w.go() }, w.art, w.count > 1 && el('b', { textContent: String(w.count) }), el('span', { textContent: titled(w.name) })));
  return el('div', { className: 'swait' },
    el('div', { className: 'swho' }, el('b', { textContent: `Ждут приказа: ${total}` }), el('small', { textContent: 'касание — к нему на карте' })),
    el('div', { className: 'faces' }, ...faces, waiters.length > 6 && el('button', { type: 'button', className: 'wface more', onclick: all, textContent: `ещё ${waiters.length - 6} ›` })),
    el('small', { className: 'swhy', textContent: 'Ход можно закончить и так: они простоят ход.' }));
}

export interface SummaryActions {
  jump(id: Section): void;
  look(cell: Cell): void;
  tab(name: string): void;
  wait(): void;
}

export function summaryCards(plan: TurnPlan, flow: StockFlow, rows: readonly Ahead[], waiters: readonly Waiter[], act: SummaryActions): (HTMLElement | null)[] {
  return [waiting(waiters, act.wait), el('div', { className: 'scards' }, money(plan, act.jump), stock(flow, act.jump), ahead(rows, act.look, act.tab))];
}
