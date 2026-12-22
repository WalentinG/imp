// Вкладка «Рынок»: двадцать товаров на одном листе, в строке цена и сделка; на телефоне — изделия или сырьё. Вокруг — marketParts.ts, строка — marketRow.ts.
import { TRADE_GOODS, type TradeGood } from '@imp/rules/content';
import type { Priced } from '@imp/rules/modules/trade';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { isPc } from './fit.ts';
import { lastTrades, tradedLast } from './marketLast.ts';
import { counters, costly, planTag, scarce } from './marketParts.ts';
import { marketRow } from './marketRow.ts';
import type { Party } from './party.ts';
import { quickSale, RAW } from './quickSale.ts';
import { sellButton } from './saleButtons.ts';
import { shell, type ShellExits } from './shell.ts';
import { heading } from './shellParts.ts';
import { spotlight } from './spotlight.ts';
import { trade } from './tradeOrders.ts';

export interface MarketScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
  /** Открыть лист, где стоит товар, и подсветить его строку. */
  look(good: string): void;
}

/** Слева изделия и лошади, справа сырьё: по десять. */
const SIDES: readonly { readonly name: string; readonly goods: readonly TradeGood[] }[] = [
  { name: 'Изделия', goods: TRADE_GOODS.filter((good) => !RAW.includes(good)) },
  { name: 'Сырьё', goods: RAW },
];

/** `haul` — открыть экран «Перевозка». */
export function marketScreen(first: Party, actions: { draft(next: Draft): void; haul(): void }, exits: ShellExits): MarketScreen {
  const view = shell('market-screen sh-premium', exits);
  const sheet = el('div', { className: 'eco market' });
  let now = first;
  let touched: TradeGood | null = null;
  /** Какую половину видно на телефоне. */
  let side = 0;
  /** На листе прошлый ход, а не ведомость. */
  let past = false;

  function show(next: Party): void {
    if (next.events !== now.events) [past, touched] = [false, null];
    now = next;
    const { me, draft } = now;
    const seen = seenOf(now);
    const { prices } = trade(seen);
    const was = new Map(now.events.filter((e) => e.type === 'trade/priced').map((e) => [(e.data as Priced).good, (e.data as Priced).from]));
    const column = (goods: readonly TradeGood[], title: string | null): HTMLElement => el('div', { className: 'mk-col' }, title !== null && heading(title),
      ...goods.map((good) => marketRow({ seen, me, draft, price: prices[good], was: was.get(good) ?? prices[good], touched: touched === good, set: (to, what) => ((touched = what), actions.draft(to)) }, good)));
    fill(sheet, ...(past ? [lastTrades(now)] : isPc() ? [el('div', { className: 'mk-two' }, ...SIDES.map(({ name, goods }) => column(goods, name)))] : [tabs(), column(SIDES[side]!.goods, null)]));

    const sale = quickSale(seen, draft, me);
    const deeds = [
      sale.gain > 0 && !past && sellButton(sale.gain, () => ((touched = null), actions.draft(sale.draft))),
      (past || tradedLast(now)) && button(past ? 'К торгу' : 'Прошлый ход', () => ((past = !past), show(now)), 'mk-past'),
    ].filter((b) => b !== false);
    view.show(now, {
      title: past ? 'Прошлый ход' : 'Рынок', page: sheet,
      top: el('div', { className: 'mk-top' }, ...counters(seen, draft, me, actions.haul), deeds.length > 0 && el('div', { className: 'mk-deeds' }, ...deeds)),
      left: scarce(seen, draft, me, look), right: costly(seen, draft, me, look),
      leftTag: planTag(seen, draft, me, 'offers'), rightTag: planTag(seen, draft, me, 'bids'),
      help: ['«+» купит, «−» продаст; сделки идут в конце хода.', 'Каждая единица занимает трюм, каждый купленный товар — ещё и заявку.', 'Черта под ценой: слева дёшево, справа дорого.', 'Бледное откроет наука.'],
    });
  }

  const tabs = (): HTMLElement => el('div', { className: 'mk-tabs' }, ...SIDES.map(({ name }, i) => {
    const b = button(name, () => ((side = i), show(now)), i === side ? 'on' : '');
    b.ariaPressed = String(i === side);
    return b;
  }));

  function look(good: string): void {
    past = false;
    side = Math.max(0, SIDES.findIndex(({ goods }) => (goods as readonly string[]).includes(good)));
    show(now);
    requestAnimationFrame(() => spotlight(sheet, good));
  }

  return { root: view.root, show, look };
}
