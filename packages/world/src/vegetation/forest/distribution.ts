// Этап forestField: где растёт лес и насколько густо. О спрайтах и деревьях не знает.
// Плотность = лесная область × поляны × мелкая неоднородность × рельеф × коридоры у дорог и рек × просветы у построек.

import { stage } from '../../core/config.js';
import type { Field, ForestField, ForestSample, Polyline, ShoreField } from '../../core/contracts.js';
import { type Ctx, pairIndex } from '../../core/context.js';
import { exp, hypot, sq } from '../../core/dmath.js';
import type { Exclusion } from '../../core/exclusion.js';
import { makeExclusion } from '../../core/exclusion.js';
import { distToLines } from '../../core/lines.js';
import { ss } from '../../core/noise.js';
import { blueprintOf } from '../../blueprint/index.js';
import type { Pond } from '../../core/contracts.js';
import { coniferShare } from './composition.js';
import type { ForestCompositionConfig, ForestDistributionConfig } from './config.js';

export function makeForestField(
  c: Ctx, F: ForestDistributionConfig, comp: Pick<ForestCompositionConfig, 'coniferBias'>,
  H: Field, shore: ShoreField, ridges: readonly Polyline[], ex: Exclusion, coniferOffset: Field = () => 0, ponds: readonly Pond[] = [],
): ForestField {
  const { fbm2 } = c.noise;
  const freq = F.regionFreq[pairIndex(c.kind)];
  // сцена по чертежу: лесные области и состав заданы чертежом, а не шумом
  const bp = blueprintOf(c.kind), town = !!bp;
  const sample = (x: number, z: number): ForestSample => {
    const y = H(x, z);
    // в воде, на самой кромке и на островках в море леса нет
    if (y < 0.07 || shore.at(x, z) < F.shoreMargin) return { density: 0, riverDist: 9, height: y, region: 0, foothill: 0 };
    let reg = bp ? bp.forest(c.noise, x, z).region : ss(F.regionTh[0], F.regionTh[1], fbm2(x * freq + 100, z * freq + 200));
    // пояс леса в предгорьях
    const ds = distToLines(ridges, x, z), foot = town ? 0 : exp(-sq(ds - 1.7) / 0.5) * 0.75;
    reg = Math.min(1, Math.max(reg, foot));
    if (reg < 0.04) return { density: 0, riverDist: 9, height: y, region: reg, foothill: foot };
    // поляны: шум с искажением координат, чтобы края были неровными
    const wx = fbm2(x * 0.33 + 5, z * 0.33) * 2.4, wz = fbm2(x * 0.33, z * 0.33 + 8) * 2.4;
    const n = fbm2(x * 0.7 + wx, z * 0.7 + wz), fine = fbm2(x * 2.4 + 3, z * 2.4 + 8);
    let d = reg * (town ? 0.82 + 0.18 * ss(F.clearing[0] - 0.12, F.clearing[1], n) : ss(F.clearing[0], F.clearing[1], n)) * (0.5 + 0.75 * fine) * F.density;
    for (const p of ponds) d *= ss(1.05, 1.5, hypot((x - p.x) / p.rx, (z - p.z) / p.rz));
    // на крутом и на высоком леса нет
    const e = 0.14, sl = hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
    d *= ss(0.75, 0.3, sl) * (town ? ss(1.5, 1.15, y) : ss(1.05, 0.75, y));
    // коридоры вдоль дорог и рек, просветы вокруг построек
    const dr = ex.riverDist(x, z);
    d *= ss(0.16, 0.42, ex.roadDist(x, z)) * ss(0.2, 0.5, dr);
    for (const f of ex.builtNear(x, z)) {
      const q = hypot(x - f[0], (z - f[1]) * 1.4);
      if (q < f[2] * 1.3) d *= ss(f[2] * 0.75, f[2] * 1.3, q);
    }
    return { density: Math.min(1, d), riverDist: dr, height: y, region: reg, foothill: foot };
  };
  return {
    sample,
    density: (x, z) => sample(x, z).density,
    conifer: bp
      ? (x, z) => Math.max(0, Math.min(1, bp.forest(c.noise, x, z).conifer + (fbm2(x * 0.9 + 30, z * 0.9 + 2) - 0.5) * 0.5))
      : (x, z, s) => coniferShare(c, comp, x, z, s, coniferOffset(x, z)),
  };
}

export const forestFieldStage = stage({
  name: 'forestField',
  deps: ['coast', 'height', 'ridges', 'rivers', 'realm', 'settlement'],
  params: (o) => ({ distribution: o.config.forest.distribution, coniferBias: o.config.forest.composition.coniferBias, rivers: o.layers.rivers }),
  run: (i, p, c) => makeForestField(c, p.distribution, p, i.height, i.coast.shore, i.ridges, makeExclusion(i.settlement.roads, p.rivers ? i.rivers : [], i.settlement.placements), i.realm.coniferOffset, i.settlement.ponds),
});
