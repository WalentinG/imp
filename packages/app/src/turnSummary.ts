// «Сводка» листа «Конец хода»: казна строкой, «Ещё не поздно» — предложения держав и всё, что простаивает (`idleSpots.ts`),
// и четыре дела державы карточками, как вкладки игры: «Хозяйство», «Рынок», «Наука», «Страны»; ниже — кто работает на карте.
// Сводка говорит картинкой и числом; подробности — во вкладке, её открывает касание.
import { el } from './dom.ts';
import { artUrl } from './economyArt.ts';
import { figure, titled } from './economyParts.ts';
import { wares } from './freightView.ts';
import { icon } from './icons.ts';
import type { IdleSpot } from './idleSpots.ts';
import { signIcon } from './mapSigns.ts';
import type { Offer, OfferKind } from './offers.ts';
import { signOf } from './signView.ts';
import type { Ahead } from './turnAhead.ts';
import type { Coin } from './turnMoney.ts';
import { ITEM_PART, groupOf, type GroupId, type Section } from './turnParts.ts';
import type { PlanRow, TurnPlan } from './turnPlan.ts';
import type { Flow, StockFlow } from './turnStock.ts';
import type { Waiter } from './waitList.ts';
import { powerName, word } from './words.ts';

type Cell = { readonly x: number; readonly y: number };
type Kids = (HTMLElement | null | false)[];
const sum = (n: number): string => n.toLocaleString('ru-RU').replace('-', '−');
const signed = (n: number): string => `${n < 0 ? '−' : '+'}${sum(Math.abs(n))}`;

export interface SummaryActions {
  jump(id: Section): void;
  look(cell: Cell): void;
  /** К ждущим на карту. */
  wait(): void;
  /** Исправить простой: вкладка, верфь или трюмы. */
  fix(to: IdleSpot['to']): void;
  answer(offer: Offer): void;
}

export interface SummaryData {
  readonly plan: TurnPlan;
  readonly flow: StockFlow;
  readonly ahead: readonly Ahead[];
  readonly waiters: readonly Waiter[];
  readonly idle: readonly IdleSpot[];
  readonly offers: readonly Offer[];
}

/** Казна одной строкой: было → станет, за ней приход зелёным и траты красным; касание — во вкладку. */
function purse(plan: TurnPlan, jump: (id: Section) => void): HTMLElement {
  const coin = (c: Coin, n: number): HTMLElement =>
    el('button', { type: 'button', className: `scoin ${n < 0 ? 'out' : 'in'}`, title: `${c.text}: ${signed(n)}`, onclick: () => jump(ITEM_PART[c.key] ?? 'production') }, el('i', {}, signOf(c.sign)), el('b', { textContent: signed(n) }));
  const said = plan.about ? 'Рынок — по нынешним ценам: сделки может не быть' : '';
  return el('section', { className: `spurse${plan.after < 0 ? ' owe' : ''}`, title: said },
    icon('money'), el('span', { className: 'snow' }, el('span', { textContent: sum(plan.now) }), el('em', { textContent: '→' }), el('b', { textContent: `${plan.about ? '≈ ' : ''}${sum(plan.after)}` })),
    el('span', { className: 'scoins' }, ...plan.got.map((c) => coin(c, c.n)), ...plan.spent.map((c) => coin(c, -c.n))));
}

const OFFER: Readonly<Record<OfferKind, readonly [say: string, sign: string]>> = { peace: ['предлагает мир', 'deed:peace'], ally: ['предлагает союз', 'deed:ally'], union: ['зовёт в империю', 'deed:join'] };

/** Предложение державы: мир и союз принимают здесь же; вход в империю кончает партию — его решают на «Странах». */
function offerRow(offer: Offer, act: SummaryActions): HTMLElement {
  const [say, sign] = OFFER[offer.kind];
  const union = offer.kind === 'union';
  return el('div', { className: `soffer${offer.taken ? ' taken' : ''}` }, el('i', { className: 'sflag' }, signOf(`flag:${offer.from}`), el('i', {}, signOf(sign))),
    el('b', { textContent: `${powerName(offer.from)} ${say}` }),
    el('button', { type: 'button', className: `begin${offer.taken || union ? '' : ' main'}`, textContent: union ? 'К «Странам»' : offer.taken ? 'Принято ✓' : 'Принять', title: offer.taken ? 'Касание снимет ответ' : '', onclick: () => (union ? act.fix('Страны') : act.answer(offer)) }));
}

/** «Ещё не поздно»: что простаивает плитками — отряды, наука, рабочие, верфь, трюмы; касание ведёт исправить. */
function late({ waiters, idle, offers }: SummaryData, act: SummaryActions): HTMLElement | null {
  const open = offers.filter((o) => o.taken || o.verdict.ok);
  if (!waiters.length && !idle.length && !open.length) return null;
  const face = (pic: HTMLElement | null, title: string, note: string, count: number, go: () => void): HTMLElement =>
    el('button', { type: 'button', className: 'wface', title: note ? `${title}: ${note}` : title, onclick: go }, el('i', {}, pic), count > 0 && el('b', { textContent: String(count) }), el('span', { textContent: title }), note && el('small', { textContent: note }));
  const people = waiters.slice(0, 4).map((w) => face(w.art, titled(w.name), 'ждёт приказа', w.count > 1 ? w.count : 0, () => w.go()));
  return el('section', { className: 'slate' }, el('h4', { textContent: open.some((o) => !o.taken) || waiters.length || idle.length ? 'Ещё не поздно' : 'Ответы державам' }),
    ...open.map((o) => offerRow(o, act)),
    (idle.length > 0 || people.length > 0) && el('div', { className: 'faces' }, ...idle.map((s) => face(signOf(s.sign), s.title, s.note, s.count ?? 0, () => act.fix(s.to))), ...people,
      waiters.length > 4 && el('button', { type: 'button', className: 'wface more', onclick: act.wait, textContent: `ещё ${waiters.length - 4} ›` })));
}

/** Карточка дела: знак, имя и деньги дела; касание открывает его вкладку. Пустая — бледная. */
function deal(id: Section, title: string, sign: string, plan: TurnPlan, jump: (id: Section) => void, ...body: Kids): HTMLElement {
  const group: GroupId = groupOf(id);
  const coins = (list: readonly Coin[]): number => list.filter((c) => groupOf(ITEM_PART[c.key] ?? 'production') === group).reduce((n, c) => n + c.n, 0);
  const net = coins(plan.got) - coins(plan.spent);
  const kids = body.filter((x): x is HTMLElement => !!x);
  return el('button', { type: 'button', className: `sdeal${kids.length ? '' : ' none'}`, title: `${title}: подробно`, onclick: () => jump(id) },
    el('span', { className: 'sdhead' }, el('i', {}, signOf(sign)), el('b', { textContent: title }), net !== 0 && el('span', { className: net < 0 ? 'out' : 'in' }, icon('money'), signed(net)), el('em', { textContent: '›' })),
    ...(kids.length ? kids : [el('small', { textContent: 'ничего' })]));
}

/** «сделают: 2 доски, 1 чугун» — слово и картинки. */
const said = (text: string, goods: Readonly<Record<string, number | undefined>>): HTMLElement | null =>
  Object.values(goods).some(Boolean) ? el('span', { className: 'ssaid' }, el('small', { textContent: text }), wares(goods)) : null;

const signs = (rows: readonly PlanRow[]): HTMLElement | null =>
  rows.length ? el('span', { className: 'ssigns' }, ...rows.slice(0, 5).map((r) => el('i', { title: r.text }, signOf(r.sign))), rows.length > 5 && el('small', { textContent: `ещё ${rows.length - 5}` })) : null;

/** Наука плана: картинка, имя и полоса накопленного. */
const study = (a: Ahead): HTMLElement => {
  const bar = (n: number, cls: string): HTMLElement => {
    const fill = el('i', { className: cls });
    fill.style.width = `${(n * 100) / a.bar!.of}%`;
    return fill;
  };
  return el('span', { className: 'sstudy', title: `${a.title}: ${a.note}` }, el('i', {}, signOf(a.sign)), el('span', {}, el('b', { textContent: a.title }), el('span', { className: 'abar' }, el('span', {}, bar(a.bar!.was, 'was'), bar(a.bar!.will, 'will')))));
};

/** Кто работает на карте: фигура, что делает и сколько осталось; касание — туда. */
function field(works: readonly Ahead[], troops: readonly PlanRow[], act: SummaryActions): HTMLElement | null {
  if (!works.length && !troops.length) return null;
  const item = (a: Ahead): HTMLElement => el('button', { type: 'button', className: 'swork', title: a.title, onclick: () => (a.cell ? act.look(a.cell) : act.jump('works')) }, workSign(a), el('span', { textContent: a.title.slice(a.title.indexOf(': ') + 2) }), el('small', { textContent: a.note }));
  return el('section', { className: 'sfield' }, ...works.slice(0, 6).map(item),
    (troops.length > 0 || works.length > 6) && el('button', { type: 'button', className: 'swork', onclick: () => act.jump(troops.length ? 'forces' : 'works') }, signs(troops), el('span', { textContent: troops.length ? 'Войска и флот' : `ещё ${works.length - 6}` }), el('em', { textContent: '›' })));
}

/** Фигура отряда со значком работы. */
export function workSign(a: Ahead): HTMLElement {
  const work = a.work ? el('span', { className: 'awork' }) : null;
  if (work) work.innerHTML = signIcon(a.work!);
  return el('i', { className: 'asig' }, signOf(a.sign), work);
}

export function summaryCards(data: SummaryData, act: SummaryActions): (HTMLElement | null)[] {
  const { plan, flow, ahead } = data;
  const rows = (id: Section): readonly PlanRow[] => plan.parts.find((p) => p.id === id)?.rows ?? [];
  const market = rows('market');
  const [bought, sold]: [Record<string, number>, Record<string, number>] = [{}, {}];
  for (const r of market) for (const [to, from] of [[bought, r.gain], [sold, r.cost]] as const) for (const [good, n] of Object.entries(from ?? {})) if (good !== 'money' && n) to[good] = (to[good] ?? 0) + n;
  const made: Record<string, number> = {};
  for (const r of rows('production')) for (const [good, n] of Object.entries(r.gain ?? {})) made[good] = (made[good] ?? 0) + (n ?? 0);
  const { jump } = act;
  return [
    purse(plan, jump),
    late(data, act),
    el('div', { className: 'sdeals' },
      deal('production', 'Хозяйство', 'Хозяйство', plan, jump, said('сделают', made), signs(rows('production').filter((r) => !r.gain)), said('привезут', flow.haul)),
      deal('market', 'Рынок', 'Рынок', plan, jump, said('купить', bought), said('продать', sold)),
      deal('science', 'Наука', 'Наука', plan, jump, ...ahead.filter((a) => a.bar).map(study)),
      deal('countries', 'Страны', 'Страны', plan, jump, ...rows('countries').slice(0, 3).map((r) => el('span', { className: 'ssaid' }, el('i', {}, signOf(r.sign)), el('small', { textContent: r.text }))))),
    field(ahead.filter((a) => a.cell), rows('forces'), act),
  ];
}

const goodPicture = (code: string): HTMLElement => (artUrl('workers', code) ? figure('workers', code) : figure('goods', code));
/** Товар плиткой: картинка, имя, было → станет и за что. */
function tile({ code, net, was, will, why, about }: Flow): HTMLElement {
  const name = word('good', word('worker', code));
  const side = net < 0 ? 'out' : net > 0 ? 'in' : 'even';
  const count = was === undefined ? el('b', { textContent: `${net > 0 ? '+' : net < 0 ? '−' : ''}${Math.abs(net)}` }) : el('span', { className: 'swas' }, `${was} → `, el('b', { textContent: `${about ? '≈ ' : ''}${will}` }));
  return el('span', { className: `stile ${side}`, title: `${titled(name)}: ${why.join(', ')}` }, goodPicture(code), el('span', { className: 'sname', textContent: titled(name) }), count, el('small', { textContent: why.join(' · ') }));
}

const group = (title: string, flows: readonly Flow[]): HTMLElement[] =>
  flows.length ? [el('small', { className: 'shead', textContent: title }), el('div', { className: 'stiles' }, ...flows.map(tile))] : [];

/** «Хозяйство», внизу «Производства»: склад по товарам — что уйдёт и что придёт. */
export function stockTiles(flow: StockFlow): HTMLElement | null {
  const tiles = [...group('Со склада уйдёт', flow.out), ...group('Придёт', flow.in), ...group('Уйдёт и придёт', flow.through)];
  return tiles.length ? el('div', { className: 'sstock' }, ...tiles) : null;
}
