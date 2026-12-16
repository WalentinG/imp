// Малые страны на торгах: запись в настройке партии (В1–В5). Склада и казны у них нет.
// Страна, которая стоит на карте, продаёт сырьё со своей земли (В6).

import type { PowerId } from '../../core/index.ts';
import { START_PRICE, isTradeGood, type TradeGood } from '../../content/index.ts';
import type { ReadCtx, Settings } from '../../engine/index.ts';
import { CIVILIANS, lotOf, yieldOf, type CiviliansState } from '../civilians/api.ts';
import { POLITICS, minorsLeft, minorsOnMap, type PoliticsState } from '../politics/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../technology/api.ts';
import { waysIn } from '../transport/api.ts';
import { TRADE, type Lots } from './api.ts';
import { lotsError } from './checks.ts';

export interface Minor {
  readonly id: string;
  /** В2: что предлагает каждый ход. У страны на карте этого поля нет (В6). */
  readonly sells?: Lots;
  /** В3: сколько покупает за ход по стартовой цене. */
  readonly buys?: Lots;
}

export interface TradeSettings {
  readonly minors?: readonly Minor[];
}

/** Малые страны партии в порядке настройки; без настройки их нет (В5). */
export const minorsOf = (settings: Settings): readonly Minor[] => (settings.modules[TRADE] as TradeSettings | undefined)?.minors ?? [];

/** Что продаёт земля страны с карты за ход. */
export interface Harvest {
  readonly sells: Lots;
  /** Й31: сколько из этого дают клетки, купленные державой. */
  readonly shares: Readonly<Record<PowerId, Lots>>;
}

/** В6, Й30: сырьё связанных клеток страны, с каждой — меньшее из выработки и уровня перевозки; едой и богатствами не торгуют (Т1, Й13). */
export function harvest({ board, read }: Pick<ReadCtx, 'board' | 'read'>, country: string): Harvest {
  const land = read<CiviliansState>(CIVILIANS);
  const sells: Lots = {};
  const shares: Record<PowerId, Lots> = {};
  const put = (lots: Lots, good: TradeGood, n: number): void => {
    lots[good] = (lots[good] ?? 0) + n;
  };
  for (const [cell, way] of waysIn(board, read<PoliticsState>(POLITICS), land, read<TechnologyState>(TECHNOLOGY), country)) {
    const crop = yieldOf(board, land, cell);
    if (!crop || !isTradeGood(crop.good)) continue;
    const count = Math.min(crop.amount, Math.max(way.land, way.water));
    if (!count) continue;
    put(sells, crop.good, count);
    const buyer = lotOf(land, cell);
    if (buyer) put((shares[buyer] ??= {}), crop.good, count);
  }
  return { sells, shares };
}

/** Страны на торгах этого хода: с карты — со своей землёй (В6), если ещё не присоединились (А14); остальные — по настройке (В8). */
export function minorsAt(ctx: ReadCtx): readonly Minor[] {
  const onMap = minorsOnMap(ctx.settings);
  const left = minorsLeft(ctx.settings, ctx.read<PoliticsState>(POLITICS));
  return minorsOf(ctx.settings)
    .filter((m) => !onMap.includes(m.id) || left.includes(m.id))
    .map((m) => (onMap.includes(m.id) ? { ...m, sells: harvest(ctx, m.id).sells } : m));
}

/** Проверка настройки на старте партии. Имя отличает страну в событиях, поэтому не повторяется. */
export function checkMinors(settings: Settings): void {
  const names = new Set<PowerId>(settings.powers);
  const onMap = minorsOnMap(settings);
  for (const { id, sells, buys } of minorsOf(settings)) {
    if (!id || names.has(id)) throw new Error(`trade: имя малой страны пустое или занято: ${id}`);
    names.add(id);
    if (sells && onMap.includes(id)) throw new Error(`trade: ${id} стоит на карте и продаёт со своей земли, поле sells лишнее`);
    const wrong = lotsError(sells ?? {}) ?? lotsError(buys ?? {});
    if (wrong) throw new Error(`trade: малая страна ${id}: ${wrong}`);
  }
}

/** В3: чем дороже, тем меньше берёт; половина округляется вверх. В целых числах, без дробей. */
export const wants = (minor: Minor, good: TradeGood, price: number): number =>
  Math.floor((2 * (minor.buys?.[good] ?? 0) * START_PRICE[good] + price) / (2 * price));
