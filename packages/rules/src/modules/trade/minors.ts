// Малые страны на торгах: запись в настройке партии (В1–В5). Склада и казны у них нет.
// Страна, которая стоит на карте, продаёт сырьё со своей земли (В6).

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board } from '../../board/index.ts';
import { START_PRICE, isTradeGood, type TradeGood } from '../../content/index.ts';
import type { ReadCtx, Settings } from '../../engine/index.ts';
import { CIVILIANS, yieldOf, type CiviliansState } from '../civilians/api.ts';
import { POLITICS, cellsOf, minorsLeft, minorsOnMap, type PoliticsState } from '../politics/api.ts';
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

/** В6: всё сырьё, что даёт земля страны за ход; едой не торгуют (Т1). */
function harvest(board: Board, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, minor: string): Lots {
  const lots: Lots = {};
  for (const cell of cellsOf(board, politics, minor)) {
    const crop = yieldOf(board, land, cell);
    if (crop && isTradeGood(crop.good)) lots[crop.good] = (lots[crop.good] ?? 0) + crop.amount;
  }
  return lots;
}

/** Страны на торгах этого хода: с карты — со своей землёй (В6), если ещё не присоединились (А14); остальные — по настройке (В8). */
export function minorsAt(ctx: ReadCtx): readonly Minor[] {
  const onMap = minorsOnMap(ctx.settings);
  const [politics, land] = [ctx.read<PoliticsState>(POLITICS), ctx.read<CiviliansState>(CIVILIANS)];
  const left = minorsLeft(ctx.settings, politics);
  return minorsOf(ctx.settings)
    .filter((m) => !onMap.includes(m.id) || left.includes(m.id))
    .map((m) => (onMap.includes(m.id) ? { ...m, sells: harvest(ctx.board, politics, land, m.id) } : m));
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
