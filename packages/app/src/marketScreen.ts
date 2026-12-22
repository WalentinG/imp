// Вкладка «Рынок»: ведомость всех товаров на одном листе — две колонки, в строке цена, склад и сделка; сверху трюмы, заявки и итог денег.
import type { Game } from '@imp/rules';
import { TRADE_GOODS, type TradeGood } from '@imp/rules/content';
import type { Priced } from '@imp/rules/modules/trade';
import { TECHNOLOGY, bidLimit, type TechnologyState } from '@imp/rules/modules/technology';
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { titled } from './economyParts.ts';
import { holdSplitOf } from './holdSplit.ts';
import { holdsCaption } from './holdsWindow.ts';
import { icon } from './icons.ts';
import { lastTrades } from './marketLast.ts';
import { marketRow, signed } from './marketRow.ts';
import type { Party } from './party.ts';
import { quickSale, RAW } from './quickSale.ts';
import { sellButton } from './saleButtons.ts';
import { shell, type ShellExits } from './shell.ts';
import { checkDeal, dealOf, freeHolds, lotsOf, trade, tradePlanOf } from './tradeOrders.ts';
import { word } from './words.ts';

export interface MarketScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

/** Слева изделия и лошади, справа сырьё: по десять. */
const COLUMNS: readonly (readonly TradeGood[])[] = [TRADE_GOODS.filter((good) => !RAW.includes(good)), RAW];

/** Сколько занято из скольких: корабль — трюмы, весы — заявки. */
const gauge = (sign: string, n: number, of: number, label: string): HTMLElement => {
  const said = `${label}: ${n} из ${of}`;
  return el('span', { className: n >= of ? 'amt full' : 'amt', title: said, role: 'img', ariaLabel: said }, icon(sign), el('b', { textContent: `${n}/${of}` }));
};

/** Трюмы рынка кнопкой: под числом — чем заняты остальные; касание открывает деление трюмов. */
const holdsButton = (amount: HTMLElement, caption: string, busy: boolean, onclick: () => void): HTMLElement =>
  el('button', { type: 'button', className: busy ? 'holds-btn busy' : 'holds-btn', title: `${caption}. Коснитесь, чтобы поделить трюмы`, onclick }, amount, el('small', { textContent: caption }));

/** Деньги плана по нынешним ценам: выручка продаж минус покупки целиком. */
function balance(seen: Game, draft: Draft, me: string): HTMLElement | null {
  const prices = trade(seen).prices as Readonly<Record<string, number>>;
  const plan = tradePlanOf(seen, draft, me);
  const sum = (lots: Readonly<Record<string, number>>, side: 1 | -1): number => Object.entries(lots).reduce((all, [good, n]) => all + side * n * (prices[good] ?? 0), 0);
  const total = sum(plan.offers, 1) + sum(plan.bids, -1);
  if (!lotsOf(plan)) return null;
  const said = `Деньги по плану рынка: ${signed(total)}`;
  return el('span', { className: `amt ${total < 0 ? 'bad' : 'gain'}`, title: said, role: 'img', ariaLabel: said }, icon('money'), el('b', { textContent: signed(total) }));
}

/** `holds` — открыть окно «Трюмы». */
export function marketScreen(first: Party, actions: { draft(next: Draft): void; holds(): void }, exits: ShellExits): MarketScreen {
  const view = shell('market-screen', exits);
  const sheet = el('div', { className: 'eco book market' });
  /** Товар, который трогали последним: если сделка в нём упёрлась, внизу сказано во что. */
  let touched: TradeGood | null = null;

  function show(now: Party): void {
    const { me, draft } = now;
    const seen = seenOf(now);
    const { prices } = trade(seen);
    const was = new Map(now.events.filter((e) => e.type === 'trade/priced').map((e) => [(e.data as Priced).good, (e.data as Priced).from]));
    const shelf = shelfOf(seen, me);
    const set = (next: Draft, good: TradeGood): void => ((touched = good), actions.draft(next));
    const said = el('p', { className: 'why soft' }, why(seen, draft, me));
    const tell = (text: string): void => void (said.textContent = text);
    const [busy, free] = [lotsOf(tradePlanOf(seen, draft, me)), freeHolds(seen, draft, me)];
    const ties = [
      holdsButton(gauge('ship:merchant', busy, free, 'трюмы для рынка'), holdsCaption(holdSplitOf(seen, draft, me)), free === 0, actions.holds),
      gauge('Рынок', Object.keys(tradePlanOf(seen, draft, me).bids).length, bidLimit(seen.state.modules[TECHNOLOGY] as TechnologyState, me), 'заявки на покупку'),
      balance(seen, draft, me),
    ];
    const sale = quickSale(seen, draft, me);
    if (sale.gain > 0) ties.push(sellButton(sale.gain, () => ((touched = null), actions.draft(sale.draft))));
    fill(sheet,
      el('div', { className: 'ledger' }, ...COLUMNS.map((goods) => el('div', { className: 'col' },
        ...goods.map((good) => marketRow({ seen, me, draft, price: prices[good], was: was.get(good) ?? prices[good], stock: shelf[good], full: busy >= free, set, tell }, good))))),
      said,
      lastFolded(now));
    view.show(now, {
      title: 'Рынок', top: el('div', { className: 'topline' }, ...ties), page: sheet,
      help: ['«+» купит, «−» продаст; сделка идёт в конце хода.', 'Каждая сделка занимает трюмы, покупка — ещё и заявку.', 'Бледное откроет наука.'],
    });
  }

  /** Во что упёрлась сделка последнего тронутого товара, словами без кодов. */
  function why(seen: Game, draft: Draft, me: string): string {
    if (!touched) return '';
    const n = dealOf(seen, draft, me, touched);
    const next = checkDeal(seen, draft, me, touched, n < 0 ? n - 1 : n + 1);
    return next.ok ? '' : `${titled(word('good', touched))}: ${plain(next.reason)}`;
  }

  return { root: view.root, show };
}

/** Причина отказа без кодов товаров. */
const plain = (reason: string): string => reason.replace(/^заявок больше (\d+)$/, 'заявок на покупку уже $1').replace(/^на складе нет столько .*/, 'больше на складе нет').replace(/^[a-z][A-Za-z]*: \d+, а трюмов всего (\d+)$/, 'трюмов всего $1').replace(/[a-z][A-Za-z]*/g, (code) => `«${word('good', code)}»`);

/** Прошлый ход свёрнут: ведомость остаётся на одном экране. */
function lastFolded(party: Party): HTMLElement | null {
  const last = lastTrades(party);
  return last && el('details', { className: 'past' }, el('summary', { textContent: 'Прошлый ход' }), last);
}
