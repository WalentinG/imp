// Сделки хода по одному товару (Т5–Т7, Ф1–Ф5, Б2–Б6, Б8, Ц6, В2–В4, Ю6). Порядок товаров и расчёт со складом — index.ts.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Good, TradeGood } from '../../content/index.ts';
import type { Cut, Deal, TradePlan } from './api.ts';
import { wants, type Minor } from './minors.ts';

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
  /** null — малая страна: ни трюмов, ни счёта деньгам (В4). */
  readonly trader: Trader | null;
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
const minorSide = (minor: Minor, able: number): Side => ({ id: minor.id, trader: null, able, left: able });

/**
 * Торги одним товаром; `traders` стоят в порядке Б3. Сначала державы между собой (Б4), потом продают странам,
 * потом покупают у них. `relation` — отношения державы со страной: по ним страна выбирает, с кем торговать раньше (Б8).
 * `atWar` — воюют ли двое: между ними сделок нет (Ю6).
 * Тратит трюмы и деньги держав.
 */
export function tradeGood(good: TradeGood, price: number, traders: readonly Trader[], minors: readonly Minor[], relation: (power: PowerId, minor: string) => number, atWar: (a: string, b: string) => boolean): GoodResult {
  const affordable = new Map(traders.map((t) => [t, Math.floor(t.money / price)]));
  // Т6, Т7: больше, чем есть на складе и в свободных трюмах, не предложить.
  const ourSellers = traders.filter((t) => t.plan.offers[good]).map((t) => side(t, Math.min(t.plan.offers[good]!, t.shelf[good], t.free)));
  const ourBuyers = traders.filter((t) => t.plan.bids[good]).map((t) => side(t, Math.min(t.plan.bids[good]!, t.holds, affordable.get(t)!)));
  const minorSellers = minors.map((m) => minorSide(m, m.sells?.[good] ?? 0));
  const minorBuyers = minors.map((m) => minorSide(m, wants(m, good, price)));
  const [sellers, buyers] = [[...ourSellers, ...minorSellers], [...ourBuyers, ...minorBuyers]];

  const deals: Deal[] = [];
  const sell = (seller: Side, buyer: Side): void => {
    if (atWar(seller.id, buyer.id)) return;
    const carrier = buyer.trader ?? seller.trader!; // Ф3, Ф4
    const count = Math.min(seller.left, buyer.left, carrier.holds);
    if (count === 0) return;
    seller.left -= count;
    buyer.left -= count;
    carrier.holds -= count;
    if (buyer.trader) buyer.trader.money -= count * price;
    deals.push({ seller: seller.id, buyer: buyer.id, good, count, price });
  };
  // Б8: сортировка устойчива, при равных отношениях остаётся порядок Б3.
  const favored = (ours: readonly Side[], minor: Side): Side[] => [...ours].sort((a, b) => relation(b.id, minor.id) - relation(a.id, minor.id));
  for (const seller of ourSellers) for (const buyer of ourBuyers) sell(seller, buyer);
  for (const buyer of minorBuyers) for (const seller of favored(ourSellers, buyer)) sell(seller, buyer);
  for (const seller of minorSellers) for (const buyer of favored(ourBuyers, seller)) sell(seller, buyer);
  // Ф5: страны между собой не торгуют.

  const cuts: Cut[] = [];
  /** `limit` — что урезало план до торгов, `rest` — почему не разошлось остальное. */
  const cut = ({ id, able, left }: Side, kind: Cut['side'], planned: number, limit: Cut['reason'], rest: Cut['reason'] = 'market'): void => {
    if (able - left < planned) cuts.push({ power: id, side: kind, good, planned, count: able - left, reason: left > 0 ? rest : limit });
  };
  // Малая страна ещё купила бы, а везти продавцу нечем: дело в трюмах, а не в спросе.
  const unserved = (s: Side): boolean => buyers.some((b) => !b.trader && b.left > 0 && !atWar(s.id, b.id));
  for (const s of ourSellers) {
    const { plan, shelf, free, holds } = s.trader!;
    cut(s, 'offer', plan.offers[good]!, shelf[good] <= free ? 'stock' : 'holds', holds === 0 && unserved(s) ? 'holds' : 'market');
  }
  for (const b of ourBuyers) cut(b, 'bid', b.trader!.plan.bids[good]!, b.able < affordable.get(b.trader!)! ? 'holds' : 'money');

  const total = (sides: readonly Side[]): number => sides.reduce((sum, s) => sum + s.able, 0);
  return { deals, cuts, demand: total(buyers), supply: total(sellers) };
}
