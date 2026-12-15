// Этап items: сводит результаты всех этапов расстановки в один список в порядке расстановки
// и подставляет растениям оттенки. Ничего не считает сам.

import { stage } from '../core/config.js';
import type { Built, Item } from '../core/contracts.js';

/** Слой постройки по схеме из шестнадцати. */
export function layerOfBuilt(p: Built): number {
  if (p.set === 'bridges' || p.set === 'ports') return 12;
  if (p.set === 'econ2') return 11;
  if (p.set === 'towns') return 13;
  if (p.set === 'econ') return p.index <= 7 ? 11 : 13;
  if (p.set === 'harbor') return p.index <= 3 || p.index >= 10 ? 12 : 13;
  if (p.set === 'ships' || p.set === 'units') return 14;
  if (p.set === 'capitals' || p.set === 'minorcaps' || p.set === 'townforts' || p.set === 'towns2' || p.set === 'villages' || p.set === 'settle2') return 13;
  return 9;
}

export const itemsStage = stage({
  name: 'items',
  deps: ['settlement', 'massifs', 'forest', 'undergrowth', 'rocks', 'coastRocks', 'plantTint'],
  params: () => null,
  run: (i) => {
    const out: Item[] = [];
    for (const p of i.settlement.placements) out.push({ set: p.set, index: p.index, x: p.x, z: p.z, scale: p.scale, role: 'placed', layer: layerOfBuilt(p) });
    for (const m of i.massifs) out.push({ set: m.set, index: m.index, x: m.x, z: m.z, scale: m.scale, role: 'massif', layer: 2, tint: m.snow ? [0.93, 0.97, 1.05] : [1, 1, 1] });
    i.forest.items.forEach((it, k) => out.push({ ...it, tint: i.plantTint.forest[k] }));
    i.undergrowth.items.forEach((it, k) => out.push({ ...it, tint: i.plantTint.undergrowth[k] }));
    for (const it of i.rocks.items) out.push(it);
    for (const it of i.coastRocks.items) out.push(it);
    return out;
  },
});
