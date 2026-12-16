// Закрытая земля Нового Света (Й5, Й6): что из стоящего на карте держава не видит. Одно на `viewFor` и `seenBy`.

import type { DeepReadonly, PowerId } from '../core/index.ts';
import { zoneCell, type Board, type CellId, type ProvinceId } from '../board/index.ts';
import type { GameState } from '../engine/index.ts';
import { CIVILIANS, hiddenFrom, type CiviliansState } from '../modules/civilians/api.ts';
import type { Ship } from '../modules/navy/api.ts';
import type { PoliticsState } from '../modules/politics/api.ts';

export interface Sight {
  /** Клетки, которых держава не открыла. */
  readonly hidden: ReadonlySet<CellId>;
  readonly cell: (id: CellId) => boolean;
  /** Хозяин области известен, если открыта хотя бы одна её клетка. */
  readonly province: (id: ProvinceId) => boolean;
  /** Полки области видно, если открыта клетка, на которой их показывают. */
  readonly regiments: (id: ProvinceId) => boolean;
  /** Корабль в море показывают на первой клетке зоны; свой видно всегда. */
  readonly ship: (ship: DeepReadonly<Ship>) => boolean;
}

/** Где показывают полки области: её город, без города — первая клетка. */
export function armyCell(board: Board, province: ProvinceId): CellId {
  const { town, cells } = board.provinces.get(province)!;
  return town ?? cells[0]!;
}

export function sightOf(board: Board, state: GameState, power: PowerId): Sight {
  const hidden = hiddenFrom(board, state.settings, state.modules[CIVILIANS] as CiviliansState, power);
  const cell = (id: CellId): boolean => !hidden.has(id);
  return {
    hidden,
    cell,
    province: (id) => board.provinces.get(id)!.cells.some(cell),
    regiments: (id) => cell(armyCell(board, id)),
    ship: ({ owner, at }) => owner === power || at === undefined || cell(zoneCell(board, at)),
  };
}

/** Чьи области и колонии держава видит: о колонии знает, если знает хоть одну её область. */
export function realms({ owners: all, colonies }: PoliticsState, sight: Sight): Pick<PoliticsState, 'owners' | 'colonies'> {
  const owners = Object.fromEntries(Object.entries(all).filter(([id]) => sight.province(Number(id))));
  const known = new Set(Object.values(owners));
  return { owners, colonies: Object.fromEntries(Object.entries(colonies).filter(([tribe]) => known.has(tribe))) };
}
