// «Рынок», строка ведомости: товар со складом, цена с ходом и местом в пределах, одно число сделки: «−» продать, «+» купить.
import type { Game, PowerId } from '@imp/rules';
import { PRICE_LIMITS, START_PRICE, type TradeGood } from '@imp/rules/content';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { figure, titled } from './economyParts.ts';
import { stepper } from './stepper.ts';
import { closedGood, opensGood } from './stockShelf.ts';
import { checkDeal, dealOf, withDeal } from './tradeOrders.ts';
import { word } from './words.ts';

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export interface Row {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  readonly price: number;
  /** Цена прошлого хода; та же — стрелки нет. */
  readonly was: number;
  readonly stock: number;
  /** Все свободные трюмы заняты: товар не бледнеет, упор виден по «+» и счётчику. */
  readonly full: boolean;
  /** Записать новый черновик; `good` — чтобы экран сказал, во что упёрлась сделка. */
  set(next: Draft, good: TradeGood): void;
  /** Сказать словами под ведомостью: касание товара называет его — на телефоне подсказки нет. */
  tell(text: string): void;
}

export function marketRow({ seen, me, draft, price, was, stock, full, set, tell }: Row, good: TradeGood): HTMLElement {
  const n = dealOf(seen, draft, me, good);
  const can = (to: number): boolean => checkDeal(seen, draft, me, good, to).ok;
  // Неизученное — как в «Хозяйстве»: купить нельзя, «+» нет; бледное, пока нечего продать.
  const closed = closedGood(seen.state.modules[TECHNOLOGY] as TechnologyState, me, good);
  const shut = !n && ((closed && !stock) || (!full && !can(1) && !can(-1)));
  const [low, high] = [START_PRICE[good] * PRICE_LIMITS.min, START_PRICE[good] * PRICE_LIMITS.max];
  const name = titled(word('good', good));
  const at = el('i');
  at.style.left = `${Math.min(100, Math.max(0, ((price - low) * 100) / (high - low)))}%`;
  const trend = price > was ? '▲' : price < was ? '▼' : '';
  const said = `${name}: цена ${price}${trend ? ` (было ${was})` : ''}, пределы ${low}–${high}; на складе ${stock}${closed ? `; откроет наука «${opensGood(good)}»` : ''}`;
  const row = el('div', { className: ['row', shut && 'shut', closed && 'closed', n > 0 && 'buy', n < 0 && 'sell'].filter(Boolean).join(' '), title: said },
    el('span', { className: 'art', role: 'img', ariaLabel: said, onclick: () => tell(said) }, figure('goods', good), stock > 0 && el('b', { textContent: String(stock) })),
    el('span', { className: 'cost', ariaHidden: 'true' }, el('b', { textContent: String(price) }), trend && el('em', { className: price > was ? 'up' : 'down', textContent: trend }), el('span', { className: 'gauge' }, at)),
    stepper(n, can, (to) => set(withDeal(seen, draft, me, good, to), good), { name, say: signed, less: can }));
  row.dataset.good = good; // сюда ведёт монета из карточки клетки
  return row;
}
