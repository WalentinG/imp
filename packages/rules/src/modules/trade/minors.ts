// Малые страны: до этапа дипломатии — запись в настройке партии (В1–В5). Склада и казны у них нет.

import type { PowerId } from '../../core/index.ts';
import { START_PRICE, type TradeGood } from '../../content/index.ts';
import type { Settings } from '../../engine/index.ts';
import { TRADE, type Lots } from './api.ts';
import { lotsError } from './checks.ts';

export interface Minor {
  readonly id: string;
  /** В2: что предлагает каждый ход. */
  readonly sells?: Lots;
  /** В3: сколько покупает за ход по стартовой цене. */
  readonly buys?: Lots;
}

export interface TradeSettings {
  readonly minors?: readonly Minor[];
}

/** Малые страны партии в порядке настройки; без настройки их нет (В5). */
export const minorsOf = (settings: Settings): readonly Minor[] => (settings.modules[TRADE] as TradeSettings | undefined)?.minors ?? [];

/** Проверка настройки на старте партии. Имя отличает страну в событиях, поэтому не повторяется. */
export function checkMinors(minors: readonly Minor[], powers: readonly PowerId[]): void {
  const names = new Set(powers);
  for (const { id, sells, buys } of minors) {
    if (!id || names.has(id)) throw new Error(`trade: имя малой страны пустое или занято: ${id}`);
    names.add(id);
    const wrong = lotsError(sells ?? {}) ?? lotsError(buys ?? {});
    if (wrong) throw new Error(`trade: малая страна ${id}: ${wrong}`);
  }
}

/** В3: чем дороже, тем меньше берёт; половина округляется вверх. В целых числах, без дробей. */
export const wants = (minor: Minor, good: TradeGood, price: number): number =>
  Math.floor((2 * (minor.buys?.[good] ?? 0) * START_PRICE[good] + price) / (2 * price));
