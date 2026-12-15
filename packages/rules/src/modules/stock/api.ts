// Что другие модули видят у stock. Склад никого не знает: расход и приход ему
// объявляют событиями из этого файла, ответ он даёт событиями же.
//
//   фаза 0:      claim(id, power, cost)  →  stock/spent {id} или stock/refused {id, reason}
//   торговля:    claim(…), как в фазе 0
//   поступление: deposit(power, goods)   →  stock/received, потом claim(…), как в фазе 0
//   гражданские: claim(…), как в фазе 0
//   финансы:     claim(…), как в фазе 0; account(power, change, limit) — без ответа, отказа не бывает
//
// Приход можно объявить и раньше, например в производстве: склад примет его в поступлении, один раз.
// Запросы должны быть объявлены раньше, чем stock сработает в этой фазе (он последний в MODULES).

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Bundle, Good } from '../../content/index.ts';

export const STOCK = 'stock';

/** Товары державы, не меньше нуля (С1), казна `money` — меньше нуля, когда держава в долгу (Д1, Д5), — и предел долга. */
export type Shelf = Record<Good, number> & { limit: number };
export type StockState = Record<PowerId, Shelf>;

export interface Claim {
  /** Номер запроса; по нему заказчик узнаёт ответ. Уникален в пределах хода. */
  readonly id: string;
  readonly power: PowerId;
  readonly cost: Bundle;
}
export interface Refusal extends Claim {
  readonly reason: string;
}
export interface Deposit {
  readonly power: PowerId;
  readonly goods: Bundle;
}

export interface Account {
  readonly power: PowerId;
  /** На сколько изменить казну; может увести её и ниже предела долга. */
  readonly change: number;
  /** Новый предел долга. */
  readonly limit: number;
}

/** Данные события stock/plundered: добыча за столицу державы (Э13). */
export interface Plunder {
  /** Захватчик столицы. */
  readonly power: PowerId;
  /** Павшая держава. */
  readonly from: PowerId;
  readonly money: number;
}

export const claim = (id: string, power: PowerId, cost: Bundle): GameEvent => ({ type: 'stock/claim', data: { id, power, cost } });
export const deposit = (power: PowerId, goods: Bundle): GameEvent => ({ type: 'stock/deposit', data: { power, goods } });
export const account = (power: PowerId, change: number, limit: number): GameEvent => ({ type: 'stock/account', data: { power, change, limit } });

/** Сколько можно потратить: товара — сколько есть, денег — казна и предел долга вместе (Д8, Д9). */
export const available = (shelf: DeepReadonly<Shelf>, good: Good): number => (good === 'money' ? Math.max(0, shelf.money + shelf.limit) : shelf[good]);

/** Хватает ли на складе державы на этот набор. */
export function has(state: DeepReadonly<StockState>, power: PowerId, cost: Bundle): boolean {
  const shelf = state[power];
  return !!shelf && Object.entries(cost).every(([good, n]) => available(shelf, good as Good) >= (n ?? 0));
}

/** Списал ли склад запрос `id` в этом ходу. */
export function granted(events: readonly GameEvent[], id: string): boolean {
  return events.some((e) => e.type === 'stock/spent' && (e.data as Claim).id === id);
}
