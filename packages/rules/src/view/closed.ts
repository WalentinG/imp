// Закрытая земля Нового Света (Й5, Й6): что из стоящего на карте держава не видит. Одно на `viewFor` и `seenBy`.

import type { DeepReadonly, PowerId } from '../core/index.ts';
import { landingCell, type Board, type CellId, type ProvinceId } from '../board/index.ts';
import type { GameState } from '../engine/index.ts';
import { CIVILIANS, hiddenFrom, type CiviliansState } from '../modules/civilians/api.ts';
import { seaCell, type Ship } from '../modules/navy/api.ts';
import type { PoliticsState } from '../modules/politics/api.ts';

export interface Sight {
  /** Клетки, которых держава не открыла. */
  readonly hidden: ReadonlySet<CellId>;
  readonly cell: (id: CellId) => boolean;
  /** Хозяин области известен, если открыта хотя бы одна её клетка. */
  readonly province: (id: ProvinceId) => boolean;
  /** Полки области видно, если открыта клетка, на которой их показывают. */
  readonly regiments: (id: ProvinceId) => boolean;
  /** Щ53: клетка корабля в море: чужой с высадкой — у берега цели, если область известна; прочие — на `seaCell`. Дома — null. */
  readonly berth: (ship: DeepReadonly<Ship>) => CellId | null;
  /** Корабль в море видно, если открыта его клетка (`berth`); свой видно всегда. */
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
  const province = (id: ProvinceId): boolean => board.provinces.get(id)!.cells.some(cell);
  const berth = ({ owner, at, spot, mission }: DeepReadonly<Ship>): CellId | null => {
    if (at === undefined) return null;
    const shore = owner !== power && mission?.kind === 'landing' && province(mission.to!) ? landingCell(board, mission.to!, at, cell) : null;
    return shore ?? seaCell(board, { at, spot });
  };
  return {
    hidden,
    cell,
    province,
    berth,
    regiments: (id) => cell(armyCell(board, id)),
    ship: (ship) => ship.owner === power || ship.at === undefined || cell(berth(ship)!),
  };
}

/** Щ53: на какой клетке держава видит корабль в море; дома — null. */
export const shipCell = (board: Board, state: GameState, power: PowerId): Sight['berth'] => sightOf(board, state, power).berth;

/** Чьи области и колонии держава видит: о колонии знает, если знает хоть одну её область. */
export function realms({ owners: all, colonies }: PoliticsState, sight: Sight): Pick<PoliticsState, 'owners' | 'colonies'> {
  const owners = Object.fromEntries(Object.entries(all).filter(([id]) => sight.province(Number(id))));
  const known = new Set(Object.values(owners));
  return { owners, colonies: Object.fromEntries(Object.entries(colonies).filter(([tribe]) => known.has(tribe))) };
}
