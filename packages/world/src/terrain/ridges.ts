// Этапы ridges и massifs (слой 02): линии хребтов и горные накладки вдоль них.

import { stage } from '../core/config.js';
import type { Massif, Point, Polyline, ShoreField } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { cos, hypot, sin } from '../core/dmath.js';
import { distToLines } from '../core/lines.js';
import { blueprintOf } from '../blueprint/index.js';
import type { MountainsConfig } from './config.js';

/** Хребты: одна–три ломаные в глубине суши, в основном поперёк взгляда. В мире «как на референсе» один хребет сверху. */
export function makeRidges(c: Ctx, D: ShoreField): Polyline[] {
  const { cols, rows, rnd } = c;
  const bp = blueprintOf(c.kind);
  if (bp) return bp.ridges;
  const ref = c.kind === 'ref';
  const ridges: Polyline[] = [];
  const want = ref ? 0 : c.kind === 'realm' ? 5 + Math.floor(rnd(1) * 3) : 1 + Math.floor(rnd(1) * 2.5);
  let t = 0;
  if (ref) {
    const Ln = ([[5.2, 1.5], [7.6, 2.1], [10.2, 2.5], [13.4, 3.3]] as Point[]).filter((p) => D.at(p[0], p[1]) > 0.8);
    if (Ln.length >= 2) ridges.push(Ln);
  }
  while (ridges.length < want && t < (c.kind === 'realm' ? 900 : 260)) {
    t++;
    const x = 2 + rnd(t, 1) * (cols - 4), z = 2 + rnd(t, 2) * (rows - 7);
    if (D.at(x, z) < 2.3 || (ridges.length && distToLines(ridges, x, z) < 3.6)) continue;
    const a0 = (rnd(t, 3) - 0.5) * 1.1, Ln: Polyline = [[x, z]];
    for (const dir of [1, -1]) {
      let px = x, pz = z, aa = a0;
      for (let k = 0; k < 3; k++) {
        aa += (rnd(t * 31 + k, dir + 5) - 0.5) * 0.7;
        const nx = px + cos(aa) * 2.3 * dir, nz = pz + sin(aa) * 1.2 * dir;
        if (D.at(nx, nz) < 1.7 || nx < 1 || nx > cols - 1 || nz < 1.5) break;
        px = nx;
        pz = nz;
        if (dir > 0) Ln.push([px, pz]);
        else Ln.unshift([px, pz]);
      }
    }
    if (Ln.length >= 2) ridges.push(Ln);
  }
  return ridges;
}

const mod3 = (i: number): number => ((i % 3) + 3) % 3;

/** Накладки: массивы вдоль линии хребта, гребни на концах, отроги спереди. */
export function makeMassifs(c: Ctx, M: Pick<MountainsConfig, 'sprites' | 'massifScale' | 'massifOffset' | 'secondRow'>, D: ShoreField, ridges: readonly Polyline[]): Massif[] {
  const { rnd } = c;
  const out: Massif[] = [];
  const ok = (x: number, z: number): boolean => D.at(x, z) > 0.5;
  ridges.forEach((Ln, r) => {
    const snow = rnd(r, 40) > 0.35, pts: Point[] = [];
    for (let i = 0; i < Ln.length - 1; i++) {
      const a = Ln[i], b = Ln[i + 1], len = hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 1.6));
      for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    pts.push(Ln[Ln.length - 1]);
    pts.forEach((p, i) => {
      const j = r * 17 + i;
      if (M.sprites === 'typed') {
        // тип гор задаёт хребет: со снегом молодые острые, без снега старые сглаженные или лесистые; на концах иногда плато.
        // Размер растёт от концов хребта к середине.
        // два ряда: нечётные точки стоят дальше и выше, чтобы за передними вершинами не было голого склона
        const back = i % 2 === 1 ? 0.75 : 0;
        if (ok(p[0], p[1] + M.massifOffset - back)) {
          const end = Math.min(i, pts.length - 1 - i), size = end === 0 ? 1 : 2;
          const type = end === 0 && rnd(j, 46) < 0.35 ? 3 : snow ? 0 : rnd(r, 47) < 0.5 ? 1 : 2;
          out.push({ set: j & 1 ? 'mountainsb' : 'mountains', index: size * 4 + type, x: p[0] + (rnd(j, 41) - 0.5) * 0.5, z: p[1] + M.massifOffset - back, scale: 1.4 + 0.2 * rnd(j, 42), snow: false });
        }
      } else if (i % 2 === 0 && ok(p[0], p[1] + M.massifOffset))
        out.push({ set: 'massifs', index: snow ? j & 1 : 2 + (j & 1), x: p[0] + (rnd(j, 41) - 0.5) * 0.5, z: p[1] + M.massifOffset, scale: M.massifScale + 0.1 * rnd(j, 42), snow });
      if (M.secondRow && i % 2 === 1 && ok(p[0], p[1] + 2.7))
        out.push({ set: 'massifs', index: 2 + (j & 1), x: p[0] + (rnd(j, 43) - 0.5) * 0.6, z: p[1] + 2.7, scale: 0.62 + 0.1 * rnd(j, 44), snow: false });
      if (i % 2 === 0 && ok(p[0] + 0.9, p[1] + 3.2))
        out.push({ set: 'ridge', index: 3 + (j % 3), x: p[0] + 0.9, z: p[1] + 3.2, scale: 0.8 + 0.2 * rnd(j, 45), snow: false });
    });
    const a = pts[0], b = pts[pts.length - 1];
    if (D.at(a[0] - 1.5, a[1] + 1.4) > 0.5) out.push({ set: 'ridge', index: mod3(r), x: a[0] - 1.5, z: a[1] + 1.4, scale: 0.9, snow: false });
    if (D.at(b[0] + 1.5, b[1] + 1.4) > 0.5) out.push({ set: 'ridge', index: mod3(r + 1), x: b[0] + 1.5, z: b[1] + 1.4, scale: 0.9, snow: false });
  });
  return out;
}


export const ridgesStage = stage({
  name: 'ridges',
  deps: ['coast'],
  params: (o) => ({ seed: o.seed, kind: o.kind }),
  run: (i, _p, c) => makeRidges(c, i.coast.shore),
});

export const massifsStage = stage({
  name: 'massifs',
  deps: ['coast', 'ridges'],
  params: (o) => ({ sprites: o.kind === 'realm' ? 'classic' as const : blueprintOf(o.kind)?.mountains ?? o.config.mountains.sprites, massifScale: o.config.mountains.massifScale, massifOffset: o.config.mountains.massifOffset, secondRow: o.config.mountains.secondRow }),
  run: (i, p, c) => makeMassifs(c, p, i.coast.shore, i.ridges),
});
