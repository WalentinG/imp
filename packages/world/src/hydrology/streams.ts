// Этап streams (слой 08): притоки и ширина рек из сети стока.
//
// Вода из каждой точки течёт по рельефу вниз (сеть стока считает terrain/landform). Русло появляется там, где площадь
// водосбора больше порога; ширина русла растёт с расходом по степенному закону, а расход пропорционален площади водосбора.
// Источник: Leopold, Maddock. The Hydraulic Geometry of Stream Channels… USGS Professional Paper 252, 1953:
// ширина, глубина и скорость меняются с расходом как степенные функции. Показатель для ширины взят 0,5
// (общепринятое значение; по самой работе не сверено).

import { stage } from '../core/config.js';
import type { Point, Polyline } from '../core/contracts.js';
import { PointGrid, sampleLines } from '../core/lines.js';
import type { Landform } from '../terrain/landform.js';
import type { StreamsConfig } from './config.js';

export interface Streams {
  /** Притоки и ручьи: от истока до слияния или моря. */
  lines: Polyline[];
  /** Ширина по точкам притоков: доля от ширины большой реки. */
  widths: number[][];
  /** Ширина по точкам главных рек (этап rivers). */
  riverWidths: number[][];
}

export function makeStreams(S: StreamsConfig, L: Landform | null, rivers: readonly Polyline[]): Streams {
  if (!L) return { lines: [], widths: [], riverWidths: [] };
  const { W, H, res, area, rcv, land, order } = L, N = W * H;
  const width = (a: number, min: number): number => Math.max(min, Math.min(S.maxWidth, Math.sqrt(a / S.fullArea)));
  // главные реки: расход берётся из сети стока рядом с руслом и вниз по течению не убывает
  const riverWidths = rivers.map((R) => {
    let run = 0;
    return R.map((p) => {
      const i0 = Math.round(p[0] * res), j0 = Math.round(p[1] * res);
      for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) if (i >= 0 && j >= 0 && i < W && j < H && area[j * W + i] > run) run = area[j * W + i];
      return width(run, S.riverMin);
    });
  });
  // притоки: узлы с водосбором больше порога; у самого русла главной реки притоков не ищем
  const main = new PointGrid(sampleLines(rivers as Polyline[])), near = (k: number): boolean => { const i = k % W; return main.near2(i / res, (k - i) / W / res, 1, 9) < 0.09; };
  const chan = new Uint8Array(N), hasUp = new Uint8Array(N), used = new Uint8Array(N), dist = new Float32Array(N);
  for (const k of order) { dist[k] = rcv[k] >= 0 && land[rcv[k]] ? dist[rcv[k]] + 1 : 0; if (area[k] >= S.minArea && !near(k)) chan[k] = 1; }
  for (const k of order) if (chan[k] && rcv[k] >= 0 && chan[rcv[k]]) hasUp[rcv[k]] = 1;
  const heads: number[] = [];
  for (const k of order) if (chan[k] && !hasUp[k]) heads.push(k);
  heads.sort((a, b) => dist[b] - dist[a] || a - b); // длинные первыми: главный ствол притока идёт одной линией
  const lines: Polyline[] = [], widths: number[][] = [];
  const P = (k: number): Point => { const i = k % W; return [i / res, (k - i) / W / res]; };
  for (const head of heads) {
    const pts: Point[] = [], ws: number[] = [];
    let k = head;
    for (;;) {
      pts.push(P(k));
      ws.push(width(area[k], S.streamMin));
      if (used[k]) break;            // слияние с уже проведённым притоком
      used[k] = 1;
      const r = rcv[k];
      if (r < 0) break;
      if (!land[r]) { pts.push(P(r)); ws.push(ws[ws.length - 1]); break; } // устье
      if (near(r)) {                 // слияние с главной рекой: довести до её русла
        const q = P(r);
        let best: Point = q, bd = 1e9;
        for (const R of rivers) for (const p of R) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; best = p; } }
        pts.push(q, best); ws.push(ws[ws.length - 1], ws[ws.length - 1]);
        break;
      }
      k = r;
    }
    if (pts.length < S.minNodes) continue;
    // сглаживание ломаной по узлам сетки (срезание углов), концы остаются на месте
    let a = pts, w = ws;
    for (let pass = 0; pass < 2; pass++) {
      const b: Point[] = [a[0]], v: number[] = [w[0]];
      for (let i = 0; i < a.length - 1; i++) {
        b.push([a[i][0] * 0.75 + a[i + 1][0] * 0.25, a[i][1] * 0.75 + a[i + 1][1] * 0.25], [a[i][0] * 0.25 + a[i + 1][0] * 0.75, a[i][1] * 0.25 + a[i + 1][1] * 0.75]);
        v.push(w[i] * 0.75 + w[i + 1] * 0.25, w[i] * 0.25 + w[i + 1] * 0.75);
      }
      b.push(a[a.length - 1]); v.push(w[w.length - 1]);
      a = b; w = v;
    }
    lines.push(a);
    widths.push(w);
  }
  return { lines, widths, riverWidths };
}

export const streamsStage = stage({
  name: 'streams',
  deps: ['landform', 'rivers'],
  params: (o) => ({ streams: o.config.streams, on: o.layers.rivers }),
  run: (i, p) => makeStreams(p.streams, p.on ? i.landform : null, i.rivers),
});
