// Этап height (слои 02, 03, 06, 08 в высоте земли): равнина, хребты и предгорья, спуск к воде, долины рек,
// площадки под постройками.

import { stage, type SurfaceLayers } from '../core/config.js';
import type { Built, Coast, Field, Polyline, Pond } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { exp, sq } from '../core/dmath.js';
import { bakeField } from '../core/grid.js';
import { distToLines, PointGrid, sampleLines } from '../core/lines.js';
import { ss } from '../core/noise.js';
import type { MountainsConfig, ReliefConfig, ShoreSlopeConfig } from './config.js';
import type { Landform } from './landform.js';

export interface HeightConfig { relief: ReliefConfig; mountains: Pick<MountainsConfig, 'foothill' | 'foothillH'>; shoreSlope: ShoreSlopeConfig; layers: SurfaceLayers }

export function makeHeight(
  c: Ctx, cfg: HeightConfig, coast: Coast,
  ridges: readonly Polyline[], rivers: readonly Polyline[], placements: readonly Built[], ponds: readonly Pond[] = [], LF: Landform | null = null,
): Field {
  const { fbm2 } = c.noise;
  const D = coast.shore, { gentle, crag, islet } = coast;
  const C = cfg.relief, K = cfg.shoreSlope, M = cfg.mountains, layers = cfg.layers;
  // площадки под постройками: [x, z, радиус]
  const flats = placements.filter((p) => p.solid).map((p): [number, number, number] => [p.x, p.z - 0.15, Math.max(0.6, p.width * 0.75)]);
  const rv = new PointGrid(sampleLines(layers.rivers ? rivers : []));
  // площадка влияет не дальше 6,3 своего радиуса: за этим пределом её вклад меньше точности числа
  const flatCells = new Map<number, [number, number, number][]>();
  for (const q of flats) {
    const r = Math.ceil(q[2] * 6.33);
    for (let j = Math.floor(q[1]) - r; j <= Math.floor(q[1]) + r; j++) for (let i = Math.floor(q[0]) - r; i <= Math.floor(q[0]) + r; i++) {
      const key = j * 4096 + i;
      let cell = flatCells.get(key);
      if (!cell) flatCells.set(key, (cell = []));
      cell.push(q);
    }
  }
  const NO_FLATS: [number, number, number][] = [];
  return (x, z) => {
    const s = D.at(x, z);
    if (s <= 0) return layers.coast && layers.relief ? Math.max(0, islet(x, z, s)) : 0;
    // берег: ширина спуска к воде меняется вдоль линии берега, обрыв это частный случай
    const cw = layers.coast ? K.minW + (K.maxW - K.minW) * gentle(x, z) : 0.35;
    const k = ss(0, cw, s) * (0.75 + 0.25 * ss(0, cw * 2.2, s));
    if (!layers.relief) return 0.1 * k;
    // равнина: широкие пологие формы, средние неровности, мелкая фактура
    const broad = fbm2(x * 0.27 + 3, z * 0.27 + 7), flat0 = C.base + C.broad * 0.5;
    // рельеф по подъёму и эрозии: формы берутся из расчёта, от шума остаётся только мелкая фактура
    let h = LF ? C.base + LF.at(x, z) + (layers.erosion ? C.micro * (fbm2(x * 3.1 + 8, z * 3.1) - 0.5) * 2 + 0.022 * (fbm2(x * 7 + 1, z * 7 + 9) - 0.5) : 0) : C.base + C.broad * broad + C.mid * (fbm2(x * 0.9 + 1, z * 0.9 + 4) - 0.5) * 2 * 0.6
      + (layers.erosion ? C.micro * (fbm2(x * 3.1 + 8, z * 3.1) - 0.5) * 2 + 0.022 * (fbm2(x * 7 + 1, z * 7 + 9) - 0.5) : 0);
    // под поселениями ровнее
    let fl = 0;
    for (const q of flatCells.get(Math.floor(z) * 4096 + Math.floor(x)) || NO_FLATS) {
      const e = exp(-(sq(x - q[0]) + sq(z - q[1])) / (q[2] * q[2]));
      if (e > fl) fl = e;
    }
    fl = Math.min(0.8, fl * 1.1);
    h = h * (1 - fl) + flat0 * fl;
    // хребет: ядро с гребнями и широкие предгорья (только у прежней модели; у новой горы уже в формах рельефа)
    if (!LF) {
      const dS = distToLines(ridges, x, z), core = exp((-dS * dS) / 1.1), apr = exp((-dS * dS) / M.foothill);
      const wx = x + (fbm2(x * 0.6 + 11, z * 0.6) - 0.5) * 1.2, wz = z + (fbm2(x * 0.6, z * 0.6 + 17) - 0.5) * 1.2;
      const r1 = 1 - Math.abs(2 * fbm2(wx * 1.05 + 2, wz * 1.05 + 9) - 1), r2 = 1 - Math.abs(2 * fbm2(wx * 2.6 + 5, wz * 2.6 + 3) - 1);
      h += core * (0.35 + 1.25 * r1 * r1 + 0.32 * r2 * r2 * r1) + apr * M.foothillH * (0.08 + 0.3 * fbm2(x * 0.9 + 1, z * 0.9 + 5) + 0.12 * r2 * r2);
    }
    // долина реки
    const dr = rv.near2(x, z, 3, 9);
    h -= (LF ? 0.08 : 0.2) * exp(-dr / (0.06 + 0.06 * fbm2(x * 1.5, z * 1.5)));
    // чаша пруда: неглубокая, с пологими берегами; сама вода рисуется на земле
    for (const p of ponds) {
      const q = Math.sqrt(sq((x - p.x) / p.rx) + sq((z - p.z) / p.rz));
      if (q < 1.8) h -= 0.14 * ss(1.8, 0.8, q);
    }
    return Math.max(0.02, h) * k + (layers.coast ? (1 - gentle(x, z)) * ss(0.3, 0.05, s) * ss(0, 0.07, s) * K.crag * (0.015 + 0.03 * crag(x, z)) : 0);
  };
}

export const heightStage = stage({
  name: 'height',
  deps: ['coast', 'ridges', 'rivers', 'settlement', 'landform'],
  params: (o): HeightConfig => ({
    relief: o.config.relief,
    mountains: { foothill: o.config.mountains.foothill, foothillH: o.config.mountains.foothillH },
    shoreSlope: o.config.shoreSlope,
    layers: o.layers,
  }),
  // высота считается один раз по сетке, 10 узлов на клетку: столько же вершин у земли на экране
  run: (i, p, c) => bakeField(makeHeight(c, p, i.coast, i.ridges, i.rivers, i.settlement.placements, i.settlement.ponds, i.landform), c.cols, c.rows, 10),
});
