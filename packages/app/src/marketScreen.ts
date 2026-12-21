// Вкладка «Рынок»: лавка — все товары картинками, у выбранного — цена, склад и сделка; ниже прошлый ход.
import type { Game } from '@imp/rules';
import { TRADE_GOODS, type TradeGood } from '@imp/rules/content';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, bidLimit, type TechnologyState } from '@imp/rules/modules/technology';
import { el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { figure, titled } from './economyParts.ts';
import { icon } from './icons.ts';
import { dealCard, signed } from './marketCard.ts';
import { lastTrades } from './marketLast.ts';
import type { Party } from './party.ts';
import { quickSale, RAW } from './quickSale.ts';
import { sellButton } from './saleButtons.ts';
import { checkDeal, dealOf, trade, tradePlanOf } from './tradeOrders.ts';
import { word } from './words.ts';

export interface MarketScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

/** Полка сверху — изделия и лошади, снизу — сырьё: так в ряду по пять. */
const SHELVES: readonly (readonly TradeGood[])[] = [TRADE_GOODS.filter((good) => !RAW.includes(good)), RAW];

/** Сколько занято из скольких: корабль — трюмы, весы — заявки. */
const gauge = (sign: string, n: number, of: number, label: string): HTMLElement => {
  const said = `${label}: ${n} из ${of}`;
  return el('span', { className: n > of ? 'amt bad' : 'amt', title: said, role: 'img', ariaLabel: said }, icon(sign), el('b', { textContent: `${n}/${of}` }));
};

export function marketScreen(first: Party, actions: { draft(next: Draft): void }): MarketScreen {
  const root = el('section', { className: 'eco book market' });
  let chosen: TradeGood | null = null;
  let party = first;

  function tile(seen: Game, good: TradeGood, price: number, stock: number): HTMLElement {
    const { me, draft } = party;
    const n = dealOf(seen, draft, me, good);
    const shut = !n && !checkDeal(seen, draft, me, good, 1).ok && !checkDeal(seen, draft, me, good, -1).ok;
    const name = `${titled(word('good', good))}: цена ${price}, на складе ${stock}${n ? `, ${n > 0 ? 'купить' : 'продать'} ${Math.abs(n)}` : ''}`;
    const node = el('button', { type: 'button', className: ['ware', good === chosen && 'on', shut && 'shut'].filter(Boolean).join(' '), title: name, ariaLabel: name, onclick: () => ((chosen = good), show(party)) },
      el('span', { className: 'art' }, figure('goods', good), stock > 0 && el('b', { textContent: String(stock) })), el('span', { className: 'cost' }, icon('money'), String(price)), n !== 0 && el('b', { className: n > 0 ? 'buy' : 'sell', textContent: signed(n) }));
    node.ariaPressed = String(good === chosen);
    return node;
  }

  function show(now: Party): void {
    party = now;
    const { me, draft } = now;
    const seen = seenOf(now);
    const { prices } = trade(seen);
    const { bids, offers } = tradePlanOf(seen, draft, me);
    const shelf = shelfOf(seen, me);
    chosen ??= TRADE_GOODS.find((good) => dealOf(seen, draft, me, good)) ?? TRADE_GOODS.find((good) => shelf[good] > 0) ?? TRADE_GOODS[0];
    const lots = [...Object.values(bids), ...Object.values(offers)].reduce((sum, n) => sum + n, 0);
    const ties = [gauge('ship:merchant', lots, holdsOf(seen.state.modules[NAVY] as NavyState, me), 'трюмы'), gauge('Рынок', Object.keys(bids).length, bidLimit(seen.state.modules[TECHNOLOGY] as TechnologyState, me), 'заявки на покупку')];
    const sale = quickSale(seen, draft, me);
    if (sale.gain > 0) ties.push(sellButton(sale.gain, () => ((chosen = null), actions.draft(sale.draft))));
    fill(root,
      el('div', { className: 'left' },
        el('div', { className: 'topline' }, ...ties),
        ...SHELVES.map((goods) => el('div', { className: 'shelf' }, ...goods.map((good) => tile(seen, good, prices[good], shelf[good]))))),
      el('div', { className: 'right' }, dealCard({ seen, me, draft, set: actions.draft }, chosen), lastTrades(now)));
  }

  return { root, show };
}
