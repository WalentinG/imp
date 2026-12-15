// Этап undergrowth: подлесок. Кусты и молодняк на опушках, мелочь на лугах (высокая трава, пни, стволы, кусты с камнем).
// Ставится после леса и не занимает места, где уже стоят деревья.

import type { SpriteSet } from '../assets/sprites.js';
import { stage } from '../core/config.js';
import type { Field, ForestField, Item, Planting, Polyline, ShoreField } from '../core/contracts.js';
import { type Ctx, pairIndex } from '../core/context.js';
import { type Exclusion, makeExclusion } from '../core/exclusion.js';
import { distToLines } from '../core/lines.js';
import type { Occupied } from '../core/occupancy.js';
import type { UndergrowthConfig } from './config.js';
import { plantLayer } from './forest/placement.js';

const SET: SpriteSet = 'under';
// номера на листе подлеска: 0–3 кусты, 4–6 молодые деревца, 7–8 куст с камнем, 9 пень, 10 ствол, 11 высокая трава
const EDGE = [0, 1, 2, 3, 4, 5, 6, 3, 0];
const CLUTTER = [11, 11, 7, 8, 9, 10, 2, 3, 11];

export function placeUndergrowth(
  c: Ctx, U: UndergrowthConfig, scale: number, field: ForestField, H: Field, shore: ShoreField,
  ridges: readonly Polyline[], ex: Exclusion, taken: Occupied,
): Planting {
  const { cols, rows, area } = c;
  const { h2 } = c.noise;
  const occupied = taken.layer();
  const items: Item[] = [];
  const pick = (a: readonly number[], i: number): number => a[Math.floor(h2(i, 3) * a.length)];
  const put = (index: number, x: number, z: number, sc: number, density: number): void => {
    items.push({ set: SET, index, x, z, scale: sc * scale, role: 'plant', layer: plantLayer(SET, index), density });
  };
  // опушка: там, где лес редеет, но ещё не кончился; не в горах
  for (let i = 0; i < Math.round(U.edgeAttempts * area); i++) {
    const x = h2(i, 53) * cols, z = h2(i, 59) * rows, d = field.density(x, z);
    if (d < 0.035 || d > 0.3 || distToLines(ridges, x, z) < 1.6 || !occupied.free(x, z, 0.3)) continue;
    occupied.add(x, z, 0.1);
    put(pick(EDGE, i), x, z, 0.8 + 0.4 * h2(i, 13), d);
  }
  // мелочь на лугах: редко, в стороне от дорог, рек, построек и гор
  for (let i = 0; i < Math.round(U.clutter * area); i++) {
    const x = h2(i, 61) * cols, z = h2(i, 67) * rows, y = H(x, z);
    if (y < 0.12 || y > 0.75 || shore.at(x, z) < U.shoreMargin || distToLines(ridges, x, z) < 1.9 || !occupied.free(x, z, 0.75) || ex.roadDist(x, z) < 0.2 || ex.riverDist(x, z) < 0.3 || ex.nearBuilt(x, z, 1.1)) continue;
    occupied.add(x, z, 0.1);
    put(pick(CLUTTER, i), x, z, 0.75 + 0.35 * h2(i, 13), 0.85);
  }
  return { items, occupied };
}

export const undergrowthStage = stage({
  name: 'undergrowth',
  deps: ['coast', 'forestField', 'forest', 'height', 'ridges', 'rivers', 'settlement'],
  params: (o) => ({ undergrowth: o.config.undergrowth, scale: o.config.forest.placement.treeScale[pairIndex(o.kind)], rivers: o.layers.rivers }),
  run: (i, p, c) => placeUndergrowth(c, p.undergrowth, p.scale, i.forestField, i.height, i.coast.shore, i.ridges, makeExclusion(i.settlement.roads, p.rivers ? i.rivers : [], i.settlement.placements), i.forest.occupied),
});
