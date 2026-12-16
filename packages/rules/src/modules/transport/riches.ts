// Богатства с купленной земли: их везут трюмы купившего из портов той же страны, как его собственный груз (Й32).

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { isRich, type Good } from '../../content/index.ts';
import type { Settings } from '../../engine/index.ts';
import { lotOf, yieldOf, type CiviliansState } from '../civilians/api.ts';
import { minorsLeft, type PoliticsState } from '../politics/api.ts';
import type { TechnologyState } from '../technology/api.ts';
import { waysIn } from './api.ts';

/** Богатство одной купленной клетки: сколько выработано и сколько из этого ждёт трюмов в порту. */
export interface Hoard {
  readonly good: Good;
  readonly made: number;
  readonly wet: number;
  /** null — до порта клетка не связана. */
  readonly port: CellId | null;
}

/** Сырьё с тех же клеток продаёт сама страна (Й30), держава получает за него прибыль (Й31). */
export function hoards(board: Board, settings: Settings, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, science: DeepReadonly<TechnologyState>, power: PowerId): Hoard[] {
  if (!Object.values(land.lots).includes(power)) return [];
  return minorsLeft(settings, politics).flatMap((country) =>
    [...waysIn(board, politics, land, science, country)].flatMap(([cell, way]): Hoard[] => {
      const crop = lotOf(land, cell) === power ? yieldOf(board, land, cell) : null;
      return crop && isRich(crop.good) ? [{ good: crop.good, made: crop.amount, wet: Math.min(crop.amount, way.water), port: way.port }] : [];
    }),
  );
}
