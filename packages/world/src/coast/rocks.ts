// Этап coastRocks: береговые скалы. Гряды, группы глыб и мысы вдоль скалистой кромки, камни в воде у берега.
// На пологих берегах и у устьев рек скал нет.

import { stage } from '../core/config.js';
import type { Coast, Item, Planting, Point, Polyline } from '../core/contracts.js';
import { type Ctx, pairIndex } from '../core/context.js';
import { nearPoint, sampleLines } from '../core/lines.js';
import type { Occupied } from '../core/occupancy.js';
import type { CoastRocksConfig } from './config.js';

// номера на листе береговых скал: гряды, группы глыб, мысы, камни из воды (листы Gemini и Astra)
const RIDGES = [12, 13, 14, 15, 12, 13, 14, 15, 0, 1, 2, 3], BLOCKS = [4, 5, 6, 7, 16, 17, 18, 19], CAPES = [8, 9, 20, 21], IN_WATER = [10, 11, 22, 23];

export function placeCoastRocks(c: Ctx, K: CoastRocksConfig, scale: number, coast: Coast, rivers: readonly Polyline[], taken: Occupied): Planting {
  const { cols, rows, area } = c;
  const { h2, fbm2 } = c.noise;
  const D = coast.shore;
  const occupied = taken.layer();
  const items: Item[] = [];
  const rv: Point[] = sampleLines(rivers), sp = K.spacing ?? [0.34, 0.7];
  const sv = K.sizeVariety ?? 0.4;
  const pick = (a: readonly number[], i: number): number => a[Math.floor(h2(i, 3) * a.length)];
  for (let i = 0; i < Math.round(K.attempts * area); i++) {
    const x = h2(i, 83) * cols, z = h2(i, 89) * rows, s = D.at(x, z);
    // только у самой кромки, на скалистом берегу, участками
    if (s < -0.3 || s > 0.16 || coast.gentle(x, z) > 0.5 || nearPoint(rv, x, z) < 0.45 || fbm2(x * K.clusterFreq + 80, z * K.clusterFreq + 33) < K.clusterTh) continue;
    // длинные участки берега совсем без камней
    if (K.gaps && fbm2(x * 0.3 + 7, z * 0.3 + 51) < 0.25 + K.gaps * 0.5) continue;
    const sea = s < -0.04;
    if (sea ? h2(i, 7) < 0.72 || !occupied.free(x, z, sp[1]) : !occupied.free(x, z, sp[0])) continue;
    occupied.add(x, z, sea ? 0.4 : 0.24);
    const k = sea ? pick(IN_WATER, i) : h2(i, 5) < 0.42 ? pick(RIDGES, i) : h2(i, 5) < 0.9 ? pick(BLOCKS, i) : pick(CAPES, i);
    items.push({ set: 'coast', index: k, x, z: z + 0.1, scale: (sea ? 0.4 + 0.35 * h2(i, 13) : 0.62 - sv / 2 + sv * h2(i, 13)) * scale, role: 'rock', layer: 10, tint: [1, 0.99, 0.96], coastal: true });
  }
  return { items, occupied };
}

export const coastRocksStage = stage({
  name: 'coastRocks',
  deps: ['rocks', 'coast', 'rivers'],
  params: (o) => ({ coastRocks: o.config.coastRocks, scale: o.config.coastRocks.scale ?? o.config.forest.placement.treeScale[pairIndex(o.kind)], on: o.layers.coast, rivers: o.layers.rivers }),
  run: (i, p, c) => (p.on ? placeCoastRocks(c, p.coastRocks, p.scale, i.coast, p.rivers ? i.rivers : [], i.rocks.occupied) : { items: [], occupied: i.rocks.occupied.layer() }),
});
