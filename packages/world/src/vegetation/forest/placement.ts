// Этап forest: расстановка групп и отдельных деревьев по лесному полю.
// Перебирает случайные точки: точка проходит, если плотность достаточна и место свободно.
// Чем гуще лес, тем меньше просвет между деревьями, поэтому кроны собираются в массивы, а на опушке редеют.

import { stage } from '../../core/config.js';
import type { ForestField, Item, Planting } from '../../core/contracts.js';
import { type Ctx, pairIndex } from '../../core/context.js';
import { pow } from '../../core/dmath.js';
import { Occupied } from '../../core/occupancy.js';
import { pickTree, treeCatalog, type TreeAsset, type TreeCatalog } from './assets.js';
import { groupPool, treePool } from './composition.js';
import type { ForestCompositionConfig, ForestPlacementConfig } from './config.js';
import { placeEcoForest } from './ecology.js';

/** Слой предмета с листа подлеска: кусты и молодняк это растительность, остальное природные детали. */
export const plantLayer = (set: string, index: number): number => (set === 'under' && index > 6 ? 10 : 9);

export function placeForest(c: Ctx, P: ForestPlacementConfig, comp: ForestCompositionConfig, cat: TreeCatalog, field: ForestField): Planting {
  const { cols, rows, area } = c;
  const { h2 } = c.noise;
  const treeScale = P.treeScale[pairIndex(c.kind)];
  const occupied = new Occupied(cols, rows);
  const items: Item[] = [];
  const put = (a: TreeAsset, x: number, z: number, scale: number, density: number): void => {
    items.push({ set: a.sprite.set, index: a.sprite.index, x, z, scale: scale * treeScale, role: 'plant', layer: plantLayer(a.sprite.set, a.sprite.index), density, asset: a.id });
  };
  // ядро леса: группы со сросшимися кронами
  for (let i = 0; i < Math.round(P.groupAttempts * area); i++) {
    const x = h2(i, 41) * cols, z = h2(i, 43) * rows, s = field.sample(x, z);
    if (s.density < P.groupAt || !occupied.free(x, z, P.groupSpacing[0])) continue;
    occupied.add(x, z, P.groupSpacing[1]);
    const pool = groupPool(field.conifer(x, z, s), comp), a = pickTree(cat, pool, 0, h2(i, 3), i), sc = cat.pools[pool].scale;
    put(a, x, z, sc[0] + sc[1] * P.sizeVariety * h2(i, 13), s.density);
  }
  // середина и край: отдельные деревья
  for (let i = 0; i < Math.round(P.treeAttempts * area); i++) {
    const x = h2(i, 11) * cols, z = h2(i, 29) * rows, s = field.sample(x, z), d = s.density;
    if (d < P.treeAt) continue;
    const r = P.spacing[0] + P.spacing[1] * pow(1 - d, 1.7);
    if (!occupied.free(x, z, r)) continue;
    occupied.add(x, z, 0.1);
    const u = h2(i, 17), pool = treePool(s, field.conifer(x, z, s), h2(i, 5), h2(i, 7), u, comp);
    const a = pickTree(cat, pool, u, h2(i, 3), i), sc = cat.pools[pool].scale;
    put(a, x, z, sc[1] ? sc[0] + sc[1] * P.sizeVariety * h2(i, 13) : sc[0], d);
  }
  return { items, occupied };
}

export const forestStage = stage({
  name: 'forest',
  deps: ['forestField', 'realm'],
  // мир держав пока остаётся на прежней модели
  params: (o) => ({ model: o.kind === 'realm' ? 'classic' : o.config.forest.model, eco: o.config.forest.eco, placement: o.config.forest.placement, composition: o.config.forest.composition, catalog: o.config.forest.catalog }),
  run: (i, p, c) => (p.model === 'eco' ? placeEcoForest(c, p.eco, p.placement, i.forestField, i.realm.coniferOffset) : placeForest(c, p.placement, p.composition, treeCatalog(p.catalog), i.forestField)),
});
