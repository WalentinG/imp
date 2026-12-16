// Вкладка «Рынок»: мировые цены, склад, план «купить до» и «продать», сделки прошлого хода и чем урезан план.
import type { Game } from '@imp/rules';
import { TRADE_GOODS, type TradeGood } from '@imp/rules/content';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, bidLimit, type TechnologyState } from '@imp/rules/modules/technology';
import type { Cut, Deal } from '@imp/rules/modules/trade';
import { button, el, fill } from './dom.ts';
import { seenOf, type Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { icon } from './icons.ts';
import type { Party } from './party.ts';
import { moreLot, trade, tradePlanOf, withLot, type Side } from './tradeOrders.ts';
import { knowledge } from './unknown.ts';
import { word } from './words.ts';

export interface MarketScreen {
  readonly root: HTMLElement;
  show(party: Party): void;
}

const CUT: Readonly<Record<Cut['reason'], string>> = { stock: 'нет на складе', holds: 'не хватило трюмов', money: 'не хватило денег', market: 'не нашлось другой стороны' };
/** Причина отказа без кодов товаров. */
const plain = (reason: string): string => reason.replace(/[a-z][A-Za-z]*/g, (code) => `«${word('good', code)}»`);
const title = (text: string): HTMLElement => el('h3', { textContent: text });
const line = (text: string, className = ''): HTMLElement => el('p', { textContent: text, className });

export function marketScreen(first: Party, actions: { draft(next: Draft): void }): MarketScreen {
  const root = el('section', { className: 'pane' });

  function show(party: Party): void {
    const { me, draft } = party;
    const seen: Game = seenOf(party);
    const { prices } = trade(seen);
    const { name } = knowledge(party);
    const plan = tradePlanOf(seen, draft, me);
    const shelf = shelfOf(seen, me);

    /** Строка товара с числом и кнопками «−» и «+»; под недоступным «+» — причина из `check`. */
    function row(side: Side, good: TradeGood): HTMLElement {
      const n = plan[side][good] ?? 0;
      const verdict = moreLot(seen, draft, me, side, good);
      const step = (by: number): HTMLButtonElement => button(by > 0 ? '+' : '−', () => actions.draft(withLot(seen, draft, me, side, good, n + by)));
      const [less, add] = [step(-1), step(1)];
      less.disabled = n === 0;
      add.disabled = !verdict.ok;
      return el('div', { className: 'row' },
        el('span', {}, icon(good), el('b', { textContent: word('good', good) }), ` · цена ${prices[good]} · на складе ${shelf[good]}`, !verdict.ok && el('small', { className: 'warn', textContent: ` — ${plain(verdict.reason)}` })),
        el('span', { className: 'acts' }, less, el('b', { textContent: String(n) }), add));
    }

    const deals = party.events.filter((e) => e.type === 'trade/deal').map((e) => e.data as Deal).filter((d) => d.buyer === me || d.seller === me);
    const cuts = party.events.filter((e) => e.type === 'trade/cut').map((e) => e.data as Cut).filter((c) => c.power === me);
    const bids = Object.keys(plan.bids).length;

    fill(root,
      line(`Казна ${shelf.money} · трюмов ${holdsOf(seen.state.modules[NAVY] as NavyState, me)} · заявок на покупку ${bids} из ${bidLimit(seen.state.modules[TECHNOLOGY] as TechnologyState, me)}`),
      line('План держится, пока его не сменить. Купленное и выручка приходят в конце хода.', 'note'),

      title('Продать — сколько'),
      ...TRADE_GOODS.filter((good) => shelf[good] > 0 || plan.offers[good]).map((good) => row('offers', good)),
      !TRADE_GOODS.some((good) => shelf[good] > 0 || plan.offers[good]) && line('Продавать нечего.', 'note'),

      title('Купить — до скольких'),
      ...TRADE_GOODS.map((good) => row('bids', good)),

      title('Прошлый ход'),
      ...deals.map((d) => line(d.buyer === me
        ? `Куплено: ${word('good', d.good)} ${d.count} по ${d.price} — ${name(d.seller)}`
        : `Продано: ${word('good', d.good)} ${d.count} по ${d.price} — ${name(d.buyer)}`)),
      ...cuts.map((c) => line(`План урезан: ${c.side === 'bid' ? 'купить' : 'продать'} ${word('good', c.good)} — ${c.count} из ${c.planned}, ${CUT[c.reason]}.`, 'warn')),
      deals.length + cuts.length === 0 && line('Сделок не было.', 'note'),
    );
  }

  show(first);
  return { root, show };
}
