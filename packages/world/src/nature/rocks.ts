// Этап rocks: скальные выходы в предгорьях, валуны и камыш вдоль рек.

import { stage } from '../core/config.js';
import type { Field, Item, Planting, Polyline } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { type Exclusion, makeExclusion } from '../core/exclusion.js';
import { distToLines } from '../core/lines.js';
import type { Occupied } from '../core/occupancy.js';
import type { RocksConfig } from './config.js';

export function placeRocks(c: Ctx, R: RocksConfig, H: Field, ridges: readonly Polyline[], ex: Exclusion, taken: Occupied): Planting {
  const { cols, rows, area } = c;
  const { h2 } = c.noise;
  const occupied = taken.layer();
  const items: Item[] = [];
  // скальные выходы: пояс от 1,1 до 2,5 клетки от хребта, чем ближе к хребту, тем крупнее
  for (let i = 0; i < Math.round(R.outcropAttempts * area); i++) {
    const x = h2(i, 71) * cols, z = h2(i, 73) * rows, ds = distToLines(ridges, x, z), y = H(x, z);
    if (ds < 1.1 || ds > 2.5 || y < 0.2 || !occupied.free(x, z, 0.8) || ex.roadDist(x, z) < 0.3 || ex.riverDist(x, z) < 0.35 || ex.nearBuilt(x, z, 1.2)) continue;
    occupied.add(x, z, 0.3);
    items.push({ set: 'ridge', index: 6 + Math.floor(h2(i, 3) * 3), x, z, scale: 0.32 + 0.4 * h2(i, 13) * (1 - (ds - 1.1) / 1.4), role: 'rock', layer: 10, tint: [0.95, 0.95, 0.95] });
  }
  // у рек: узкая полоса вдоль русла, чуть меньше половины валуны, остальное камыш
  for (let i = 0; i < Math.round(R.riverAttempts * area); i++) {
    const x = h2(i, 97) * cols, z = h2(i, 101) * rows, dr = ex.riverDist(x, z);
    if (dr < 0.2 || dr > 0.36 || H(x, z) < 0.1 || !occupied.free(x, z, 0.34)) continue;
    occupied.add(x, z, 0.2);
    const boulder = h2(i, 7) < 0.45;
    items.push({ set: 'riverobj', index: boulder ? Math.floor(h2(i, 3) * 2) : 2 + Math.floor(h2(i, 3) * 2), x, z, scale: 0.22 + 0.2 * h2(i, 13), role: 'rock', layer: 10, tint: boulder ? [0.9, 0.9, 0.88] : [0.85, 0.9, 0.8] });
  }
  return { items, occupied };
}

export const rocksStage = stage({
  name: 'rocks',
  deps: ['undergrowth', 'height', 'ridges', 'rivers', 'settlement'],
  params: (o) => ({ rocks: o.config.rocks, rivers: o.layers.rivers }),
  run: (i, p, c) => placeRocks(c, p.rocks, i.height, i.ridges, makeExclusion(i.settlement.roads, p.rivers ? i.rivers : [], i.settlement.placements), i.undergrowth.occupied),
});
