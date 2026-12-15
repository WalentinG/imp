// Сделки хода по одному товару (Т5–Т7, Ф1–Ф3, Б2–Б6, Ц6). Порядок товаров и расчёт со складом — index.ts.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Good, TradeGood } from '../../content/index.ts';
import type { Cut, Deal, TradePlan } from './api.ts';

/** Держава на торгах. `holds` и `money` убывают от товара к товару (Б1). */
export interface Trader {
  readonly power: PowerId;
  readonly plan: DeepReadonly<TradePlan>;
  /** Склад после списаний фазы 0. */
  readonly shelf: Readonly<Record<Good, number>>;
  /** Ф1: трюмы, свободные для торговли, на начало торгов. */
  readonly free: number;
  holds: number;
  money: number;
}

/** Продавец или покупатель товара: сколько может и сколько из этого ещё осталось. */
interface Side {
  readonly id: string;
  readonly trader: Trader;
  readonly able: number;
  left: number;
}

export interface GoodResult {
  readonly deals: Deal[];
  readonly cuts: Cut[];
  /** Ц6: сколько могли купить и продать до сделок. */
  readonly demand: number;
  readonly supply: number;
}

/** Б3: ряд держав этого хода: по кругу, в нечётный ход с конца. */
export function turnOrder(powers: readonly PowerId[], turn: number): PowerId[] {
  const from = Math.floor(turn / 2) % powers.length;
  const row = [...powers.slice(from), ...powers.slice(0, from)];
  return turn % 2 ? row.reverse() : row;
}

const side = (trader: Trader, able: number): Side => ({ id: trader.power, trader, able, left: able });

/** Торги одним товаром; `traders` стоят в порядке Б3. Тратит их трюмы и деньги. */
export function tradeGood(good: TradeGood, price: number, traders: readonly Trader[]): GoodResult {
  const affordable = new Map(traders.map((t) => [t, Math.floor(t.money / price)]));
  // Т6, Т7: больше, чем есть на складе и в свободных трюмах, не предложить.
  const sellers = traders.filter((t) => t.plan.offers[good]).map((t) => side(t, Math.min(t.plan.offers[good]!, t.shelf[good], t.free)));
  const buyers = traders.filter((t) => t.plan.bids[good]).map((t) => side(t, Math.min(t.plan.bids[good]!, t.holds, affordable.get(t)!)));

  const deals: Deal[] = [];
  for (const seller of sellers)
    for (const buyer of buyers) {
      const carrier = buyer.trader; // Ф3
      const count = Math.min(seller.left, buyer.left, carrier.holds);
      if (count === 0) continue;
      seller.left -= count;
      buyer.left -= count;
      carrier.holds -= count;
      buyer.trader.money -= count * price;
      deals.push({ seller: seller.id, buyer: buyer.id, good, count, price });
    }

  const cuts: Cut[] = [];
  const cut = ({ trader, able, left }: Side, kind: Cut['side'], planned: number, limit: Cut['reason']): void => {
    if (able - left < planned) cuts.push({ power: trader.power, side: kind, good, planned, count: able - left, reason: left > 0 ? 'market' : limit });
  };
  for (const s of sellers) cut(s, 'offer', s.trader.plan.offers[good]!, s.trader.shelf[good] <= s.trader.free ? 'stock' : 'holds');
  for (const b of buyers) cut(b, 'bid', b.trader.plan.bids[good]!, b.able < affordable.get(b.trader)! ? 'holds' : 'money');
  const total = (sides: readonly Side[]): number => sides.reduce((sum, s) => sum + s.able, 0);
  return { deals, cuts, demand: total(buyers), supply: total(sellers) };
}
