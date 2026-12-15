// Что другие модули видят у stock. Склад никого не знает: расход и приход ему
// объявляют событиями из этого файла, ответ он даёт событиями же.
//
//   фаза 0:      claim(id, power, cost)  →  stock/spent {id} или stock/refused {id, reason}
//   торговля:    claim(…), как в фазе 0
//   поступление: deposit(power, goods)   →  stock/received, потом claim(…), как в фазе 0
//
// Приход можно объявить и раньше, например в производстве: склад примет его в поступлении, один раз.
// Запросы должны быть объявлены раньше, чем stock сработает в этой фазе (он последний в MODULES).

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Bundle, Good } from '../../content/index.ts';

export const STOCK = 'stock';

/** Склад каждой державы: количество каждого товара, не меньше нуля (С1). */
export type StockState = Record<PowerId, Record<Good, number>>;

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

export const claim = (id: string, power: PowerId, cost: Bundle): GameEvent => ({ type: 'stock/claim', data: { id, power, cost } });
export const deposit = (power: PowerId, goods: Bundle): GameEvent => ({ type: 'stock/deposit', data: { power, goods } });

/** Хватает ли на складе державы на этот набор. */
export function has(state: DeepReadonly<StockState>, power: PowerId, cost: Bundle): boolean {
  const shelf = state[power];
  return !!shelf && Object.entries(cost).every(([good, n]) => shelf[good as Good] >= (n ?? 0));
}

/** Списал ли склад запрос `id` в этом ходу. */
export function granted(events: readonly GameEvent[], id: string): boolean {
  return events.some((e) => e.type === 'stock/spent' && (e.data as Claim).id === id);
}
