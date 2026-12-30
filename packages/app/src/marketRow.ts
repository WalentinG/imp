// «Рынок», строка ведомости: товар, цена с ходом и местом в пределах, одно число сделки: «−» продать, «+» купить. Вид — market.css.
import type { Game, PowerId } from '@imp/rules';
import { PRICE_LIMITS, START_PRICE, type TradeGood } from '@imp/rules/content';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { el } from './dom.ts';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { shelfOf } from './economyNeeds.ts';
import { figure, titled } from './economyParts.ts';
import { refusal } from './marketLimits.ts';
import { named } from './shellParts.ts';
import { stepper } from './stepper.ts';
import { closedGood, opensGood } from './stockShelf.ts';
import { dealOf, withDeal } from './tradeOrders.ts';
import { techLink } from './techLink.ts';
import { word } from './words.ts';

export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** Имя товара в строке: длинное — короче. */
export const goodName = (good: string): string => (good === 'sugarCane' ? 'Тростник' : titled(word('good', good)));

export interface Row {
  readonly seen: Game;
  readonly me: PowerId;
  readonly draft: Draft;
  readonly price: number;
  /** Цена прошлого хода; та же — стрелки нет. */
  readonly was: number;
  /** Товар трогали последним: если сделка в нём упёрлась, строка говорит во что. */
  readonly touched: boolean;
  /** Записать новый черновик; `good` — чтобы экран запомнил, что трогали. */
  set(next: Draft, good: TradeGood): void;
}

export function marketRow({ seen, me, draft, price, was, touched, set }: Row, good: TradeGood): HTMLElement {
  const n = dealOf(seen, draft, me, good);
  const stock = shelfOf(seen, me)[good];
  const left = Math.max(0, leftOf(seen, draft, me, good));
  // Неизученное — как в «Хозяйстве»: купить нельзя; бледное, пока нечего продать.
  const closed = closedGood(seen.state.modules[TECHNOLOGY] as TechnologyState, me, good);
  const shut = closed && !stock && !n;
  const [low, high] = [START_PRICE[good] * PRICE_LIMITS.min, START_PRICE[good] * PRICE_LIMITS.max];
  const at = el('i');
  at.style.left = `${Math.min(100, Math.max(0, ((price - low) * 100) / (high - low)))}%`;
  const trend = price > was ? '▲' : price < was ? '▼' : '';
  const name = goodName(good);
  // План держится с прошлых ходов, а склад мог убыть: движок продаст, сколько есть.
  const stop = -n > stock ? (stock ? `есть только ${stock}` : 'на складе нет') : touched && n ? refusal(seen, draft, me, good, n < 0 ? n - 1 : n + 1) : '';
  const note = stop || (n > 0 ? `купить за ${n * price}` : n < 0 ? `продать за ${-n * price}` : shut ? opensGood(good) ?? 'откроет наука' : `есть ${left}`);
  const lock = shut && !stop ? opensGood(good) : null;
  const said = shut ? `${name}: откроет наука «${opensGood(good)}»` : `${name}: цена от ${low} до ${high}, на складе ${stock}${left < stock ? `, свободно ${left}` : ''}`;
  const can = (to: number): boolean => !refusal(seen, draft, me, good, to);
  const acts = stepper(n, can, (to) => set(withDeal(seen, draft, me, good, to), good), { name, say: signed, less: can });
  // Кнопка не нажимается — на ленте написано почему.
  for (const [b, to] of [[acts.firstElementChild, n - 1], [acts.lastElementChild, n + 1]] as const)
    if ((b as HTMLButtonElement).disabled) (b as HTMLElement).dataset.hot = `${name}: ${refusal(seen, draft, me, good, to)}`;
  const row = el('div', { className: ['mk-row', shut && 'shut', n > 0 && 'buy', n < 0 && 'sell'].filter(Boolean).join(' ') },
    figure('goods', good),
    el('span', { className: 'mk-name' }, el('b', { textContent: name }), el('small', { className: stop ? 'stop' : '', textContent: lock ? '' : note }, lock !== null && techLink(lock, [lock]))),
    el('span', { className: 'mk-price' }, el('b', { textContent: String(price) }, trend && el('em', { className: price > was ? 'up' : 'down', textContent: trend })), el('span', { className: 'mk-gauge' }, at)),
    acts);
  row.dataset.good = good; // сюда ведёт монета из карточки клетки
  row.role = 'group';
  return named(row, said);
}
