// Материалы улучшенных городов (Ж11–Ж14): ресурсы области не тратятся, труд не нужен.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board, CellId, ProvinceId } from '../../board/index.ts';
import { RECIPES, TOWN_BATCH, TOWN_RECIPES, type Bundle, type Good } from '../../content/index.ts';
import type { CiviliansState } from '../civilians/api.ts';
import { recipeOpen, type TechnologyState } from '../technology/api.ts';
import type { Link } from './api.ts';

/** Что город отправил: по суше, в ожидании трюмов и сверх уровня перевозки. */
export interface TownGoods {
  readonly town: CellId;
  readonly good: Good;
  readonly dry: number;
  readonly wet: number;
  readonly lost: number;
}

/** Ж11, Ж13: материалы из ресурсов области, рецепты сверху вниз; остаток меньше партии пропадает. */
function made(resources: Bundle, science: DeepReadonly<TechnologyState>, power: PowerId): [Good, number][] {
  const left: Partial<Record<Good, number>> = { ...resources };
  return TOWN_RECIPES.filter((id) => recipeOpen(science, power, id)).map((id) => {
    const input = Object.entries(RECIPES[id].input) as [Good, number][];
    const count = Math.min(...input.map(([good, n]) => Math.floor((left[good] ?? 0) / (n * TOWN_BATCH))));
    for (const [good, n] of input) left[good] = (left[good] ?? 0) - count * n * TOWN_BATCH;
    return [RECIPES[id].output, count];
  });
}

/** Груз всех улучшенных городов державы. `carried` — что отдают клетки каждой области с учётом уровня перевозки (Ж12). */
export function townGoods(
  board: Board,
  land: DeepReadonly<CiviliansState>,
  science: DeepReadonly<TechnologyState>,
  power: PowerId,
  ways: ReadonlyMap<CellId, Link>,
  carried: ReadonlyMap<ProvinceId, Bundle>,
): TownGoods[] {
  return land.towns.flatMap((town) => {
    const link = ways.get(town);
    if (!link) return []; // чужой город
    // Ж14: уровень перевозки — на все материалы вместе; по суше, сколько даёт её уровень, до лучшего добирает вода (П5).
    let dryLeft = link.land;
    let wetLeft = Math.max(link.land, link.water) - link.land;
    return made(carried.get(board.cells[town]!.province) ?? {}, science, power).map(([good, count]) => {
      const dry = Math.min(count, dryLeft);
      const wet = Math.min(count - dry, wetLeft);
      dryLeft -= dry;
      wetLeft -= wet;
      return { town, good, dry, wet, lost: count - dry - wet };
    });
  });
}
