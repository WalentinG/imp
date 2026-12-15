// Этап rivers (слой 08): русла рек.

import { stage } from '../core/config.js';
import type { Polyline, ShoreField } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { hypot, sin } from '../core/dmath.js';
import { blueprintOf } from '../blueprint/index.js';
import { distToLines } from '../core/lines.js';

/** Реки: от предгорий или из глубины суши вниз к ближайшему берегу, с излучинами. */
export function makeRivers(c: Ctx, D: ShoreField, ridges: readonly Polyline[]): Polyline[] {
  const { cols, rows, rnd } = c;
  const bp = blueprintOf(c.kind);
  if (bp) return bp.rivers;
  const ref = c.kind === 'ref';
  const rivers: Polyline[] = [];
  const dS = (x: number, z: number): number => distToLines(ridges, x, z);
  const realm = c.kind === 'realm';
  const want = ref ? 1 : realm ? 7 + Math.floor(rnd(2) * 3) : 1 + Math.floor(rnd(2) * 2);
  for (let r = 0, tr = 0; r < want && tr < (realm ? 400 : 80); tr++) {
    let x: number, z: number;
    if (ref && tr < 6) {
      x = 7.4 + tr * 0.5;
      z = 4.2 + rnd(tr, 56);
    } else if (ridges.length) {
      const Ln = ridges[(r + tr) % ridges.length], p = Ln[Math.floor(rnd(tr, 50) * Ln.length)];
      x = p[0] + (rnd(tr, 51) - 0.5) * 2;
      z = p[1] + 1.7 + rnd(tr, 52);
    } else {
      x = 2 + rnd(tr, 53) * (cols - 4);
      z = 2 + rnd(tr, 54) * (rows - 4);
    }
    const x0 = x, z0 = z;
    if (D.at(x, z) < 1.6 || rivers.some((R) => R.some((q) => hypot(q[0] - x0, q[1] - z0) < 3))) continue;
    const pts: Polyline = [[x, z]];
    let dx = 0, dz = 1;
    const ph = rnd(tr, 55) * 6;
    for (let k = 0; k < (realm ? 120 : 70); k++) {
      // вниз по склону к берегу, с инерцией
      const e = 0.35, gx = D.at(x + e, z) - D.at(x - e, z), gz = D.at(x, z + e) - D.at(x, z - e), gl = hypot(gx, gz) || 1;
      let vx = -gx / gl + dx * 1.3, vz = -gz / gl + dz * 1.3;
      // излучины
      const m = sin(k * 0.8 + ph) * 0.55;
      vx += -dz * m * 1.7;
      vz += dx * m * 1.7;
      // прочь от хребта
      if (ridges.length) {
        if (dS(x, z) < 1.4) {
          const e2 = 0.3, sx = dS(x + e2, z) - dS(x - e2, z), sz = dS(x, z + e2) - dS(x, z - e2);
          vx += sx * 4;
          vz += sz * 4;
        }
      }
      const vl = hypot(vx, vz) || 1;
      dx = vx / vl;
      dz = vz / vl;
      x += dx * 0.62;
      z += dz * 0.62;
      // на большой равнине русло может закрутиться в петлю: такая река отбрасывается
      if (realm && pts.some((q, n) => n < pts.length - 6 && hypot(q[0] - x, q[1] - z) < 0.7)) { pts.length = 0; break; }
      pts.push([x, z]);
      if (D.at(x, z) < -0.12 || x < 0.3 || z < 0.3 || x > cols - 0.3 || z > rows - 0.3) break;
    }
    if (pts.length >= 6 && D.at(x, z) < 0.1) {
      rivers.push(pts);
      r++;
    }
  }
  return rivers;
}

export const riversStage = stage({
  name: 'rivers',
  deps: ['coast', 'ridges'],
  params: (o) => ({ seed: o.seed, kind: o.kind }),
  run: (i, _p, c) => makeRivers(c, i.coast.shore, i.ridges),
});
