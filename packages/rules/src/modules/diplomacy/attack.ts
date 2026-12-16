// На кого можно нападать: войны, которых требует атака или высадка (Ю5, Й16, Й17, Й43). Одно на приказы army и navy и на саму фазу боёв.

import type { PowerId } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { CIVILIANS, hiddenFrom, lotOf, type CiviliansState } from '../civilians/api.ts';
import { POLITICS, hostOf, tribesOnMap, type PoliticsState } from '../politics/api.ts';
import { DIPLOMACY, atWar, type DiplomacyState } from './api.ts';

/** Й16: держава не открыла в области ни одной клетки. */
export function uncharted({ board, settings, read }: ReadCtx, power: PowerId, province: ProvinceId): boolean {
  const hidden = hiddenFrom(board, settings, read<CiviliansState>(CIVILIANS), power);
  return board.provinces.get(province)!.cells.every((cell) => hidden.has(cell));
}

/** С кем нужно воевать, чтобы напасть на область этого владельца; ничью берут без войны (Э9). */
function foes({ board, settings, read }: ReadCtx, power: PowerId, province: ProvinceId, owner: string | null): string[] {
  if (owner === null) return [];
  if (settings.powers.includes(owner)) return [owner];
  const host = hostOf(read<PoliticsState>(POLITICS), owner);
  if (host !== owner) return [host]; // Й43: колония — только при войне с хозяином
  const land = read<CiviliansState>(CIVILIANS);
  // Й17: земля в области куплена другими державами — воевать надо с каждой из них.
  const buyers = board.provinces.get(province)!.cells.flatMap((cell) => lotOf(land, cell) ?? []).filter((buyer) => buyer !== power);
  return [...(tribesOnMap(settings).includes(owner) ? [] : [owner]), ...buyers]; // Й16: племени войны не объявляют
}

/** Первый, с кем для нападения не хватает войны; null — нападать можно. `owner` — нынешний владелец: в фазе боёв он меняется. */
export const noWarWith = (ctx: ReadCtx, power: PowerId, province: ProvinceId, owner: string | null): string | null =>
  foes(ctx, power, province, owner).find((foe) => !atWar(ctx.read<DiplomacyState>(DIPLOMACY), power, foe)) ?? null;
