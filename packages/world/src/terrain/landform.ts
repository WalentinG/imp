// Этап landform (слои 02 и 03): формы рельефа из подъёма коры и речной эрозии.
//
// Модель: высота каждой точки меняется по закону мощности потока  dh/dt = U − K·A^m·S,
// где U скорость подъёма, K размываемость породы, A площадь водосбора выше точки, S уклон к точке, куда течёт вода.
// Горы растут там, где задан подъём (вдоль линий хребтов), вода режет в них долины, и рельеф приходит к равновесию:
// гребни, отроги, долины и предгорья получаются из расчёта, а не рисуются шумом.
//
// Источники:
//   Cordonnier и др. Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion. Computer Graphics Forum, 2016,
//     doi 10.1111/cgf.12820: подъём плюс закон мощности потока для построения рельефа.
//   Braun, Willett. A very efficient O(n), implicit and parallel method to solve the stream power equation…
//     Geomorphology 180–181, 2013, с. 170–179: неявный шаг по времени от устья вверх по течению.
//   Barnes, Lehman, Mulla. Priority-Flood… Computers & Geosciences 62, 2014, с. 117–127: порядок обхода от моря
//     с очередью по высоте, при котором у каждой точки есть сток и впадины не запирают воду.
// Упрощения: показатель при уклоне равен 1; осадконакопления нет; склоны круче предельного осыпаются сразу;
// единицы относительные (клетки карты), годы и метры буквально читать нельзя.

import { stage } from '../core/config.js';
import type { Polyline, ShoreField } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { exp } from '../core/dmath.js';
import { MinHeap } from '../core/heap.js';
import { distToLines } from '../core/lines.js';
import { blueprintOf } from '../blueprint/index.js';
import type { LandformConfig } from './config.js';

/** Формы рельефа на сетке и сеть стока по ним. */
export interface Landform {
  /** Узлов сетки на клетку и размер сетки в узлах. */
  res: number;
  W: number;
  H: number;
  /** Высота над морем в узлах, в клетках. */
  h: Float32Array;
  /** Площадь водосбора выше узла, в клетках². */
  area: Float32Array;
  /** Куда течёт вода из узла: номер узла ниже по течению; −1 у моря. */
  rcv: Int32Array;
  /** 1 суша, 0 море. */
  land: Uint8Array;
  /** Узлы суши в порядке от устьев вверх по течению. */
  order: Int32Array;
  /** Высота и площадь водосбора в любой точке. */
  at(x: number, z: number): number;
  areaAt(x: number, z: number): number;
}

const NB: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export function makeLandform(c: Ctx, L: LandformConfig, D: ShoreField, ridges: readonly Polyline[], channels: readonly Polyline[]): Landform {
  const st = c.stream('landform'), res = L.res, W = c.cols * res + 1, H = c.rows * res + 1, N = W * H, dx = 1 / res;
  const h = new Float32Array(N), U = new Float32Array(N), K = new Float32Array(N), land = new Uint8Array(N);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = i * dx, z = j * dx, s = D.at(x, z);
    if (s <= 0) continue;
    land[k] = 1;
    // подъём: полоса вдоль хребта (сильнее и слабее вдоль неё: вершины и седловины) плюс слабый подъём равнины
    const d = distToLines(ridges, x, z), along = 0.55 + 0.9 * st.fbm2(x * 0.45 + 13, z * 0.45 + 71);
    U[k] = L.upliftRidge * exp(-(d * d) / (L.ridgeWidth * L.ridgeWidth)) * along + L.upliftPlain * (0.4 + 1.2 * st.fbm2(x * 0.3 + 5, z * 0.3 + 40));
    // размываемость: пятна мягких и твёрдых пород
    K[k] = L.erodibility * (0.6 + 0.8 * st.fbm2(x * 0.5 + 90, z * 0.5 + 8));
    // заданное русло (сцены по чертежу): полоса слабой породы, по которой река прорезает долину
    if (channels.length) {
      const dc = distToLines(channels, x, z);
      if (dc < 0.45) { const f = 1 - dc / 0.45; K[k] *= 1 + 9 * f; U[k] *= 1 - 0.7 * f; }
    }
    // начальная поверхность: пологий подъём от берега с мелкой неровностью, чтобы у воды сразу был сток
    h[k] = 0.02 * Math.min(s, 4) + 0.01 * st.h2(i, j);
  }
  const rcv = new Int32Array(N).fill(-1), len = new Float32Array(N), area = new Float32Array(N), order = new Int32Array(N);
  const state = new Uint8Array(N); // 0 не тронут, 1 в очереди, 2 снят
  let count = 0;
  const route = (): void => {
    state.fill(0);
    count = 0;
    const heap = new MinHeap();
    // старт: узлы моря, у которых есть сосед на суше
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (land[k]) continue;
      state[k] = 2;
      for (const [di, dj] of NB) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const n = jj * W + ii;
        if (land[n] && !state[n]) { state[n] = 1; heap.push(n, h[n]); }
      }
    }
    // суша у края карты без моря рядом (сцена уходит за кадр): край тоже служит стоком
    if (!heap.size) for (let k = 0; k < N; k++) if (land[k]) { const i = k % W, j = (k - i) / W; if (!i || !j || i === W - 1 || j === H - 1) { state[k] = 1; heap.push(k, h[k]); } }
    while (heap.size) {
      const [k, key] = heap.pop();
      const i = k % W, j = (k - i) / W;
      // сток: самый крутой спуск среди уже снятых соседей (они ниже или равны по уровню заливки)
      let best = -1, bs = Infinity, bl = 1;
      for (const [di, dj, dl] of NB) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const n = jj * W + ii;
        if (state[n] === 2) {
          const s = ((land[n] ? h[n] : 0) - h[k]) / dl;
          if (s < bs) { bs = s; best = n; bl = dl; }
        } else if (!state[n] && land[n]) { state[n] = 1; heap.push(n, Math.max(h[n], key)); }
      }
      state[k] = 2;
      rcv[k] = best;
      len[k] = bl * dx;
      order[count++] = k;
    }
  };
  const cell = dx * dx;
  for (let it = 0; it < L.iterations; it++) {
    route();
    // площадь водосбора: от истоков к устьям
    for (let q = 0; q < count; q++) area[order[q]] = cell;
    for (let q = count - 1; q >= 0; q--) { const k = order[q], r = rcv[k]; if (r >= 0 && land[r]) area[r] += area[k]; }
    // неявный шаг: от устьев вверх по течению, высота ниже по течению уже новая
    for (let q = 0; q < count; q++) {
      const k = order[q], r = rcv[k], hr = r >= 0 && land[r] ? h[r] : 0;
      const f = (K[k] * Math.sqrt(area[k]) * L.dt) / len[k];
      let v = (h[k] + L.dt * U[k] + f * hr) / (1 + f);
      // склон круче предельного осыпается
      const top = hr + L.slopeMax * len[k];
      if (v > top) v = top;
      h[k] = v;
    }
  }
  route();
  for (let q = 0; q < count; q++) area[order[q]] = cell;
  for (let q = count - 1; q >= 0; q--) { const k = order[q], r = rcv[k]; if (r >= 0 && land[r]) area[r] += area[k]; }
  // сглаживание склонов (медленное сползание грунта): вершины и русла остаются, ступени сетки уходят
  const t = new Float32Array(N);
  for (let pass = 0; pass < L.smooth; pass++) {
    t.set(h);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = j * W + i;
      if (!land[k]) continue;
      h[k] = t[k] * 0.6 + 0.1 * (t[k - 1] + t[k + 1] + t[k - W] + t[k + W]);
    }
  }
  // высота вершин приводится к заданной: модель считает в относительных единицах
  let top = 0;
  for (let k = 0; k < N; k++) if (h[k] > top) top = h[k];
  const want = ridges.length ? L.peak : L.hill, sc = top > 0 ? want / top : 1;
  for (let k = 0; k < N; k++) h[k] *= sc;
  const sample = (a: Float32Array) => (x: number, z: number): number => {
    let fx = x * res, fz = z * res;
    if (fx < 0) fx = 0; else if (fx > W - 1) fx = W - 1;
    if (fz < 0) fz = 0; else if (fz > H - 1) fz = H - 1;
    let i = Math.floor(fx), j = Math.floor(fz);
    if (i > W - 2) i = W - 2;
    if (j > H - 2) j = H - 2;
    const tx = fx - i, tz = fz - j, k = j * W + i;
    return (a[k] * (1 - tx) + a[k + 1] * tx) * (1 - tz) + (a[k + W] * (1 - tx) + a[k + W + 1] * tx) * tz;
  };
  return { res, W, H, h, area, rcv, land, order: order.slice(0, count), at: sample(h), areaAt: sample(area) };
}

/** Какой моделью считать рельеф для этого мира: physical по подъёму и эрозии, classic прежними формулами. Сцены по чертежу включают physical в своих настройках. */
export function reliefModel(o: { kind: Ctx['kind']; config: { landform: LandformConfig } }): 'physical' | 'classic' {
  return o.kind === 'realm' ? 'classic' : o.config.landform.model;
}

export const landformStage = stage({
  name: 'landform',
  deps: ['coast', 'ridges'],
  params: (o) => ({ seed: o.seed, kind: o.kind, model: reliefModel(o), landform: o.config.landform }),
  run: (i, p, c) => (p.model === 'physical' ? makeLandform(c, p.landform, i.coast.shore, i.ridges, blueprintOf(c.kind)?.rivers ?? []) : null),
});
