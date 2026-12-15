// Этап realm: политическая карта мира держав. Столицы расставляются как можно дальше друг от друга,
// суша делится на провинции, провинции собираются в великие державы и малые страны.
// Границы идут по цене пути: через хребет и реку пройти дорого, поэтому они становятся естественными рубежами.

import { stage } from '../core/config.js';
import type { Coast, Country, Point, Polyline, Province, Realm } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { exp, hypot } from '../core/dmath.js';
import { MinHeap } from '../core/heap.js';
import { distToLines } from '../core/lines.js';
import type { RealmConfig } from './config.js';

const NAMES = ['Вальдмарк', 'Астерия', 'Кордава', 'Нордхольм', 'Лирения', 'Тарсис', 'Эйзенланд', 'Марения', 'Велония', 'Сильвана', 'Рутения', 'Альтамира', 'Бренна', 'Каледон', 'Остермарк', 'Морава'];
const COLORS: [number, number, number][] = [[178, 44, 44], [42, 88, 168], [214, 168, 44], [52, 130, 74], [124, 62, 150], [212, 110, 40], [60, 150, 160], [150, 150, 150], [190, 90, 130], [120, 100, 60], [96, 124, 190], [170, 190, 90]];
// облик столиц с севера на юг: готическая, кирпичная, университетская, торговая, дворцовая, южная
const CAPITAL_BY_LATITUDE = [1, 5, 6, 4, 2, 0];

const EMPTY: Realm = {
  countries: [], provinces: [],
  grid: { perCell: 1, width: 0, height: 0, province: new Int16Array(0), country: new Int16Array(0), cost: new Float32Array(0), river: new Uint8Array(0) },
  provinceAt: () => -1, countryAt: () => -1, coniferOffset: () => 0,
};

export function makeRealm(c: Ctx, R: RealmConfig, coast: Coast, ridges: readonly Polyline[], rivers: readonly Polyline[]): Realm {
  const { cols, rows } = c;
  const st = c.stream('realm'), D = coast.shore;
  const N = 4, W = cols * N + 1, H = rows * N + 1, n = W * H;
  const shore = new Float32Array(n), ridge = new Float32Array(n), river = new Float32Array(n), cost = new Float32Array(n);
  const rv: Point[] = [];
  rivers.forEach((L) => L.forEach((p) => rv.push(p)));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = i / N, z = j / N;
    shore[k] = D.at(x, z);
    if (shore[k] <= 0.05) { cost[k] = -1; continue; }
    const ds = distToLines(ridges, x, z);
    let dr = 99;
    for (const p of rv) { const d = (x - p[0]) * (x - p[0]) + (z - p[1]) * (z - p[1]); if (d < dr) dr = d; }
    ridge[k] = ds; river[k] = Math.sqrt(dr);
    cost[k] = 1 + R.ridgeBarrier * exp((-ds * ds) / 0.6) + (river[k] < 0.3 ? R.riverBarrier : 0) + 0.4 * st.fbm2(x * 0.5, z * 0.5);
  }
  // кандидаты: узлы через полклетки, не у воды и не в горах
  const cand: number[] = [], capCand: number[] = [];
  for (let j = 2; j < H - 2; j += 2) for (let i = 2; i < W - 2; i += 2) {
    const k = j * W + i;
    if (shore[k] > 0.8 && ridge[k] > 1.5) cand.push(k);
    if (shore[k] > 1.6 && ridge[k] > 3 && (river[k] < 2.2 || shore[k] < 3.5) && river[k] > 0.9) capCand.push(k);
  }
  const X = (k: number): number => (k % W) / N, Z = (k: number): number => Math.floor(k / W) / N;
  // выбор точек «как можно дальше от уже выбранных», со случайной поправкой, чтобы расстановка не была решёткой
  const seeds: number[] = [];
  const farthest = (pool: readonly number[], count: number, minGap: number, salt: number): void => {
    for (let t = 0; t < count; t++) {
      let best = -1, bd = -1;
      for (let q = 0; q < pool.length; q++) {
        const k = pool[q];
        let m = seeds.length ? 1e9 : 1;
        for (const s of seeds) { const d = hypot(X(k) - X(s), (Z(k) - Z(s)) * 1.15); if (d < m) m = d; }
        if (seeds.length && m < minGap) continue;
        m *= 0.8 + 0.4 * st.h2(k, salt);
        if (m > bd) { bd = m; best = k; }
      }
      if (best < 0) return;
      seeds.push(best);
    }
  };
  // столице нужна страна вокруг: вокруг неё должно хватать пригодной суши, иначе держава окажется на островке
  const roomy = capCand.filter((k) => { let m = 0; for (const q of cand) if (hypot(X(k) - X(q), Z(k) - Z(q)) < 5.5) m++; return m > 150; });
  farthest(roomy.length >= R.great ? roomy : capCand, R.great, 6, 1);
  const greatCount = seeds.length;
  const total = R.great * R.greatProvinces + R.minor * R.minorProvinces;
  farthest(cand, total - seeds.length, 2.6, 2);
  if (!greatCount) return EMPTY;

  // провинции: каждый узел суши достаётся ближайшему по цене пути городу
  const province = new Int16Array(n).fill(-1), dist = new Float32Array(n).fill(1e9), heap = new MinHeap();
  seeds.forEach((k, id) => { dist[k] = 0; province[k] = id; heap.push(k, 0); });
  const NB: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
  while (heap.size) {
    const [k, d] = heap.pop();
    if (d > dist[k]) continue;
    const i = k % W, j = (k - i) / W;
    for (const nb of NB) {
      const ii = i + nb[0], jj = j + nb[1];
      if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
      const q = jj * W + ii;
      if (cost[q] < 0) continue;
      const nd = d + (cost[k] + cost[q]) * 0.5 * nb[2];
      if (nd < dist[q]) { dist[q] = nd; province[q] = province[k]; heap.push(q, nd); }
    }
  }
  // соседство провинций и точки берега
  const P = seeds.length, adj: Set<number>[] = [], coastPt: (Point | null)[] = [], coastD: number[] = [];
  for (let p = 0; p < P; p++) { adj.push(new Set()); coastPt.push(null); coastD.push(3.4); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, a = province[k];
    if (a < 0) continue;
    if (i + 1 < W) { const b = province[k + 1]; if (b >= 0 && b !== a) { adj[a].add(b); adj[b].add(a); } }
    if (j + 1 < H) { const b = province[k + W]; if (b >= 0 && b !== a) { adj[a].add(b); adj[b].add(a); } }
    if (shore[k] > 0.12 && shore[k] < 0.4 && river[k] > 0.8) {
      const d = hypot(X(k) - X(seeds[a]), Z(k) - Z(seeds[a]));
      if (d < coastD[a] && d > 1.3) { coastD[a] = d; coastPt[a] = [X(k), Z(k)]; }
    }
  }
  // страны: великие державы растут от столиц по очереди, забирая ближайшую свободную соседнюю провинцию
  const owner = new Array<number>(P).fill(-1), lists: number[][] = [];
  const sd = (a: number, b: number): number => hypot(X(seeds[a]) - X(seeds[b]), Z(seeds[a]) - Z(seeds[b]));
  for (let g = 0; g < greatCount; g++) { owner[g] = g; lists.push([g]); }
  const grow = (g: number, cap: number): boolean => {
    let best = -1, bd = 1e9;
    for (const p of lists[g]) for (const q of adj[p]) if (owner[q] < 0) { const d = sd(q, cap); if (d < bd) { bd = d; best = q; } }
    if (best < 0) return false;
    owner[best] = g; lists[g].push(best);
    return true;
  };
  const stuck = new Set<number>();
  for (;;) {
    // растёт та держава, у которой сейчас меньше всего провинций
    let g = -1;
    for (let k = 0; k < greatCount; k++) if (!stuck.has(k) && lists[k].length < R.greatProvinces && (g < 0 || lists[k].length < lists[g].length)) g = k;
    if (g < 0) break;
    if (!grow(g, g)) stuck.add(g);
  }
  // малые страны: из свободных провинций, как можно дальше друг от друга
  const minorCap: number[] = [];
  for (let m = 0; m < R.minor; m++) {
    let best = -1, bd = -1;
    for (let p = 0; p < P; p++) if (owner[p] < 0) {
      let d = 1e9;
      for (const q of minorCap) d = Math.min(d, sd(p, q));
      if (!minorCap.length) d = 1 + st.h2(p, 5);
      if (d > bd) { bd = d; best = p; }
    }
    if (best < 0) break;
    owner[best] = lists.length; minorCap.push(best); lists.push([best]);
  }
  for (let round = 1; round < R.minorProvinces; round++) minorCap.forEach((cap, m) => grow(greatCount + m, cap));
  // остаток: к соседней стране, у которой меньше всего провинций; без соседей к ближайшей
  for (let pass = 0; pass < 4; pass++) for (let p = 0; p < P; p++) if (owner[p] < 0) {
    let best = -1, bs = 1e9;
    for (const q of adj[p]) if (owner[q] >= 0) { const o = owner[q], fill = lists[o].length / (o < greatCount ? R.greatProvinces : R.minorProvinces); if (fill < bs) { bs = fill; best = o; } }
    if (best < 0 && pass === 3) { let bd = 1e9; for (let q = 0; q < P; q++) if (owner[q] >= 0 && sd(p, q) < bd) { bd = sd(p, q); best = owner[q]; } }
    if (best >= 0) { owner[p] = best; lists[best].push(p); }
  }
  const capitals = [...Array(greatCount).keys(), ...minorCap];
  // облик великих держав по широте
  const byNorth = [...Array(greatCount).keys()].sort((a, b) => Z(seeds[a]) - Z(seeds[b]));
  const nameShift = Math.floor(st.h2(7, 7) * NAMES.length);
  const countries: Country[] = lists.map((provinces, id) => {
    const cap = capitals[id], great = id < greatCount, north = 1 - Z(seeds[cap]) / rows;
    let style = great ? CAPITAL_BY_LATITUDE[Math.min(5, Math.floor((byNorth.indexOf(id) / Math.max(1, greatCount)) * 6))] : (id - greatCount) % 6;
    if (great && ridge[seeds[cap]] < 4) style = 3; // цитадель на скале у гор
    return { id, name: NAMES[(id + nameShift) % NAMES.length], color: COLORS[id % COLORS.length], great, capital: cap, provinces, north, capitalStyle: style };
  });
  const provinces: Province[] = seeds.map((k, id) => ({
    id, x: X(k), z: Z(k), country: owner[id], coast: coastPt[id],
    border: [...adj[id]].some((q) => owner[q] !== owner[id]), neighbors: [...adj[id]],
  }));
  const riverNode = new Uint8Array(n);
  for (let k = 0; k < n; k++) riverNode[k] = cost[k] >= 0 && river[k] < 0.22 ? 1 : 0;
  const country = new Int16Array(n);
  for (let k = 0; k < n; k++) country[k] = province[k] < 0 ? -1 : owner[province[k]];
  const node = (x: number, z: number): number => Math.max(0, Math.min(H - 1, Math.round(z * N))) * W + Math.max(0, Math.min(W - 1, Math.round(x * N)));
  return {
    countries, provinces,
    grid: { perCell: N, width: W, height: H, province, country, cost, river: riverNode },
    provinceAt: (x, z) => province[node(x, z)],
    countryAt: (x, z) => country[node(x, z)],
    coniferOffset: (_x, z) => (0.5 - z / rows) * R.coniferByLatitude,
  };
}

export const realmStage = stage({
  name: 'realm',
  deps: ['coast', 'ridges', 'rivers'],
  params: (o) => ({ on: o.kind === 'realm', realm: o.config.realm, seed: o.seed }),
  run: (i, p, c) => (p.on ? makeRealm(c, p.realm, i.coast, i.ridges, i.rivers) : EMPTY),
});
