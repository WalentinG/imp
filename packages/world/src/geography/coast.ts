// Этап coast (слои 01 и 06): где суша, где море, какой берег.

import { stage } from '../core/config.js';
import type { Coast, ShoreField } from '../core/contracts.js';
import { type Ctx, pairIndex } from '../core/context.js';
import { hypot } from '../core/dmath.js';
import { ss } from '../core/noise.js';
import { blueprintOf } from '../blueprint/index.js';
import type { GeographyConfig } from './config.js';

export function makeCoast(c: Ctx, K: GeographyConfig): Coast {
  const { cols, rows, kind } = c;
  const { fbm2 } = c.noise;
  const gentleBias = K.rockBias[pairIndex(kind)];
  const bp = blueprintOf(kind);

  // суша: непрерывная функция от точки, больше 0,5 значит суша; вид зависит от типа мира и номера
  const landF = (x: number, z: number): number => {
    const u = x / cols - 0.5, v = z / rows - 0.5;
    const n = fbm2(x * 0.2 + 400, z * 0.2 + 500) - 0.5, n2 = fbm2(x * 0.45 + 40, z * 0.45 + 90) - 0.5;
    const edge = Math.min(x, z, cols - x, rows - z);
    let f: number;
    if (bp) f = 0.5 + bp.land(x, z) * 1.6;
    else if (kind === 'islands') f = 0.5 + (fbm2(x * 0.23 + 700, z * 0.23 + 800) - 0.54) * 2.6 + n2 * 0.5;
    else if (kind === 'ref') f = 0.5 + (u * 0.9 - v * 0.5 + 0.33) * 2.3 + n * 1.25 + n2 * 0.45 - ss(1.5, 0.2, rows - z) * 1.6 - ss(0.9, 0.1, x) * 1.2;
    else if (kind === 'coast') f = 0.5 + (u * 1.0 - v * 0.5 + 0.08) * 2.2 + n * 1.6 + n2 * 0.5;
    else if (kind === 'realm') f = 0.5 + (0.47 - hypot(u * 0.98, v * 1.04)) * 2.6 + (fbm2(x * 0.11 + 400, z * 0.11 + 500) - 0.5) * 2.1 + n * 0.9 + n2 * 0.45;
    else f = 0.5 + (0.46 - hypot(u * 1.02, v * 1.1)) * 2.4 + n * 1.5 + n2 * 0.5;
    if (kind !== 'coast' && kind !== 'ref' && !bp) f -= ss(1.3, 0.2, edge) * 1.2;
    return f;
  };
  // то же с изрезанной кромкой
  const landN = (x: number, z: number): number =>
    landF(x, z) + (fbm2(x * 0.9 + 17, z * 0.9 + 5) - 0.5) * K.rough + (fbm2(x * 2.7 + 3, z * 2.7 + 40) - 0.5) * 0.17 + (fbm2(x * 6 + 9, z * 6 + 1) - 0.5) * 0.06;

  const town = !!bp;
  const beach = bp ? bp.beach : (x: number, z: number): number => ss(K.beach[0], K.beach[1], fbm2(x * 0.24 + 50, z * 0.24 + 13));
  const gentle = bp ? bp.gentle : (x: number, z: number): number => ss(0.4 + gentleBias, 0.6 + gentleBias, fbm2(x * 0.24 + 50, z * 0.24 + 13));
  const crag = (x: number, z: number): number => {
    const r = 1 - Math.abs(2 * fbm2(x * 3.1 + 21, z * 3.1 + 4) - 1);
    return r * r * (0.55 + 0.9 * fbm2(x * 1.2 + 60, z * 1.2 + 9));
  };
  const islet = (x: number, z: number, s: number): number => {
    if (s > 0 || s < -0.5) return -1;
    const k = (1 - gentle(x, z)) * ss(-0.5, -0.24, s) * ss(-0.02, -0.1, s);
    return k > 0.2 ? (crag(x * 1.3 + 5, z * 1.3) - 0.34) * (town ? 0.4 : 0.9) * k : -1;
  };

  // поле расстояний до берега: сетка 12 узлов на клетку, два прохода
  const N = 12, W = cols * N + 1, H = rows * N + 1;
  const land = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) land[j * W + i] = landN(i / N, j / N) > 0.5 ? 1 : 0;
  const edt = (t: number): Float32Array => {
    const o = new Float32Array(W * H);
    for (let k = 0; k < o.length; k++) o[k] = land[k] === t ? 0 : 1e6;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      let v = o[k];
      if (i > 0) v = Math.min(v, o[k - 1] + 1);
      if (j > 0) {
        v = Math.min(v, o[k - W] + 1);
        if (i > 0) v = Math.min(v, o[k - W - 1] + 1.414);
        if (i < W - 1) v = Math.min(v, o[k - W + 1] + 1.414);
      }
      o[k] = v;
    }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      let v = o[k];
      if (i < W - 1) v = Math.min(v, o[k + 1] + 1);
      if (j < H - 1) {
        v = Math.min(v, o[k + W] + 1);
        if (i < W - 1) v = Math.min(v, o[k + W + 1] + 1.414);
        if (i > 0) v = Math.min(v, o[k + W - 1] + 1.414);
      }
      o[k] = v;
    }
    return o;
  };
  const dw = edt(0), dl = edt(1), sd = new Float32Array(W * H);
  for (let k = 0; k < sd.length; k++) sd[k] = land[k] ? dw[k] / N : -dl[k] / N;
  const shore: ShoreField = {
    perCell: N,
    width: W,
    height: H,
    data: sd,
    at: (x, z) => {
      const fx = Math.max(0, Math.min(W - 1.001, x * N)), fz = Math.max(0, Math.min(H - 1.001, z * N));
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * W + i;
      return sd[k] * (1 - u) * (1 - v) + sd[k + 1] * u * (1 - v) + sd[k + W] * (1 - u) * v + sd[k + W + 1] * u * v;
    },
  };
  return { shore, gentle, beach, crag, islet };
}

export const coastStage = stage({
  name: 'coast',
  deps: [],
  params: (o) => ({ seed: o.seed, kind: o.kind, size: o.size, geography: o.config.geography }),
  run: (_in, p, c) => makeCoast(c, p.geography),
});
