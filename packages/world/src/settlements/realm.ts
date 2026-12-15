// Расселение мира держав: в каждой провинции город, у моря порт, вокруг деревни и хозяйства,
// между городами дороги с мостами через реки. Столицы великих держав и малых стран стоят в своих провинциях.

import { PX_PER_CELL, SPRITES, type SpriteSet } from '../assets/sprites.js';
import type { Built, Coast, Patch, Point, Polyline, Realm, Settlement } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { hypot } from '../core/dmath.js';
import { MinHeap } from '../core/heap.js';
import { distToLines } from '../core/lines.js';

// города по облику: северные и южные
const TOWNS_NORTH = [4, 5, 8, 1], TOWNS_SOUTH = [3, 0, 2, 7], TOWN_MOUNTAIN = 6;

export function settleRealm(c: Ctx, realm: Realm, coast: Coast, ridges: readonly Polyline[], rivers: readonly Polyline[]): Settlement {
  const { cols, rows } = c;
  const st = c.stream('settle'), D = coast.shore;
  const placements: Built[] = [], patches: Patch[] = [], roads: Polyline[] = [];
  const rv: Point[] = [];
  rivers.forEach((L) => L.forEach((p) => rv.push(p)));
  const dR = (x: number, z: number): number => { let m = 99; for (const p of rv) { const d = hypot(x - p[0], z - p[1]); if (d < m) m = d; } return m; };
  const dS = (x: number, z: number): number => distToLines(ridges, x, z);
  const used: [number, number, number][] = [];
  const free = (x: number, z: number, r: number): boolean => !used.some((u) => hypot(x - u[0], z - u[1]) < r + u[2]);
  const add = (set: SpriteSet, index: number, x: number, z: number, scale: number, solid = true): number => {
    const width = (SPRITES[set][index][3] / PX_PER_CELL) * scale;
    placements.push({ set, index, x, z, scale, width, solid });
    if (solid) used.push([x, z - width * 0.2, width * 0.5]);
    return width;
  };
  const inside = (x: number, z: number): boolean => x > 1 && z > 1.4 && x < cols - 1 && z < rows - 0.8;
  // ближайшее к точке место, где можно строить
  const site = (x0: number, z0: number, minShore: number, minRidge: number, minRiver: number, r: number): Point | null => {
    for (let t = 0; t < 60; t++) {
      const a = t * 2.4, d = 0.22 * Math.sqrt(t) * 1.6, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d;
      if (inside(x, z) && D.at(x, z) > minShore && dS(x, z) > minRidge && dR(x, z) > minRiver && free(x, z, r)) return [x, z];
    }
    return null;
  };

  // ---------- города ----------
  const town: (Point | null)[] = [];
  const order = realm.provinces.map((p) => p.id).sort((a, b) => {
    const ca = realm.countries[realm.provinces[a].country], cb = realm.countries[realm.provinces[b].country];
    const ra = ca.capital === a ? (ca.great ? 0 : 1) : 2, rb = cb.capital === b ? (cb.great ? 0 : 1) : 2;
    return ra - rb || a - b;
  });
  for (const id of order) {
    const p = realm.provinces[id], country = realm.countries[p.country], cap = country.capital === id;
    const big = cap && country.great;
    const at = site(p.x, p.z, big ? 1.7 : 0.9, big ? 2.8 : 1.9, big ? 1.0 : 0.6, big ? 1.6 : 0.8) || site(p.x, p.z, 0.6, 1.3, 0.4, 0.6);
    if (!at) { town[id] = null; continue; }
    town[id] = at;
    if (big) add('capitals', country.capitalStyle, at[0], at[1] + 0.9, 0.8);
    else if (cap) add('minorcaps', country.capitalStyle, at[0], at[1] + 0.45, 0.9);
    else if (p.border && country.great && st.h2(id, 11) < 0.45) add('townforts', 1 + Math.floor(st.h2(id, 12) * 3), at[0], at[1] + 0.4, 0.8);
    else {
      const set = country.north > 0.5 ? TOWNS_NORTH : TOWNS_SOUTH;
      add('towns2', dS(at[0], at[1]) < 3 ? TOWN_MOUNTAIN : set[Math.floor(st.h2(id, 13) * set.length)], at[0], at[1] + 0.4, 0.75);
    }
  }
  // предместья у столиц великих держав
  for (const country of realm.countries) if (country.great) {
    const t = town[country.capital];
    if (!t) continue;
    for (let k = 0; k < 2; k++) {
      const a = st.h2(country.id, 20 + k) * 6.283, s = site(t[0] + Math.cos(a) * 2.5, t[1] + Math.sin(a) * 1.9, 0.7, 1.8, 0.5, 0.5);
      if (s) add('settle2', Math.floor(st.h2(country.id, 30 + k) * 4), s[0], s[1], 0.85);
    }
  }

  // ---------- порты ----------
  const port: (Point | null)[] = [];
  for (const p of realm.provinces) {
    const t = town[p.id];
    port[p.id] = null;
    if (!t || !p.coast) continue;
    const [x, z] = p.coast, e = 0.3;
    if (!inside(x, z) || !free(x, z, 0.5)) continue;
    // куда смотрит вода: против роста расстояния до берега
    const wx = -(D.at(x + e, z) - D.at(x - e, z)), wz = -(D.at(x, z + e) - D.at(x, z - e));
    const side = Math.abs(wz) >= Math.abs(wx) ? (wz > 0 ? 0 : 1) : wx < 0 ? 2 : 3;
    const country = realm.countries[p.country], big = country.great && country.capital === p.id;
    const type = big ? 3 : coast.gentle(x, z) > 0.5 ? 0 : 1;
    add('ports', type * 4 + side, x, z + 0.25, big ? 1 : 0.8);
    port[p.id] = [x, z];
    // корабль на рейде
    const l = hypot(wx, wz) || 1, sx = x + (wx / l) * 1.7, sz = z + (wz / l) * 1.7;
    if (D.at(sx, sz) < -0.7 && st.h2(p.id, 40) < (big ? 1 : 0.45)) add('ships', Math.floor(st.h2(p.id, 41) * 9), sx, sz, 0.85, false);
  }

  // ---------- дороги: поиск пути по той же сетке цен, что у границ ----------
  const G = realm.grid, N = G.perCell, W = G.width, H = G.height;
  const roadNode = new Uint8Array(W * H);
  const node = (pt: Point): number => Math.max(0, Math.min(H - 1, Math.round(pt[1] * N))) * W + Math.max(0, Math.min(W - 1, Math.round(pt[0] * N)));
  const NB: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
  const gScore = new Float32Array(W * H), from = new Int32Array(W * H), stamp = new Int32Array(W * H);
  let run = 0;
  const route = (a: Point, b: Point): number[] | null => {
    const s = node(a), goal = node(b), gx = goal % W, gz = Math.floor(goal / W);
    if (G.cost[s] < 0 || G.cost[goal] < 0) return null;
    run++;
    const heap = new MinHeap();
    gScore[s] = 0; stamp[s] = run; from[s] = -1; heap.push(s, 0);
    let guard = 0;
    while (heap.size && guard++ < 60000) {
      const [k] = heap.pop();
      if (k === goal) { const path: number[] = []; for (let q = k; q >= 0; q = from[q]) path.push(q); return path.reverse(); }
      const i = k % W, j = (k - i) / W;
      for (const nb of NB) {
        const ii = i + nb[0], jj = j + nb[1];
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const q = jj * W + ii;
        if (G.cost[q] < 0) continue;
        // по готовой дороге идти дёшево, поэтому дороги сливаются; горы обходятся
        const step = nb[2] * (roadNode[q] ? 0.35 : G.river[q] ? 5 : G.cost[q] * G.cost[q]);
        const g = gScore[k] + step;
        if (stamp[q] === run && g >= gScore[q]) continue;
        gScore[q] = g; stamp[q] = run; from[q] = k;
        heap.push(q, g + 0.35 * hypot(ii - gx, jj - gz));
      }
    }
    return null;
  };
  const bridged: Point[] = [];
  const lay = (a: Point | null, b: Point | null, main: boolean): void => {
    if (!a || !b) return;
    const path = route(a, b);
    if (!path || path.length < 3) return;
    const line: Polyline = [];
    let wet = false;
    path.forEach((k, n) => {
      const x = (k % W) / N, z = Math.floor(k / W) / N;
      if (n % 3 === 0 || n === path.length - 1) line.push([x, z]);
      const near = G.river[k] === 1;
      if (near && !wet && !roadNode[k] && !bridged.some((q) => hypot(q[0] - x, q[1] - z) < 0.9)) {
        // мост по направлению дороги: вдоль, поперёк или по одной из диагоналей
        const k2 = path[Math.min(path.length - 1, n + 2)], k0 = path[Math.max(0, n - 2)];
        const dx = (k2 % W) - (k0 % W), dz = Math.floor(k2 / W) - Math.floor(k0 / W);
        const idx = Math.abs(dx) > 2 * Math.abs(dz) ? (main ? 6 : 0) : Math.abs(dz) > 2 * Math.abs(dx) ? (main ? 7 : 1) : dx * dz > 0 ? (main ? 4 : 2) : main ? 5 : 3;
        add('bridges', idx, x, z + 0.12, 0.5, false);
        bridged.push([x, z]);
      }
      wet = near;
    });
    for (const k of path) roadNode[k] = 1;
    roads.push(line);
  };
  for (const country of realm.countries) {
    // сеть страны: от столицы к ближайшему ещё не подключённому городу, предпочитая соседние провинции
    const todo = new Set(country.provinces.filter((id) => town[id])), done: number[] = [];
    if (todo.has(country.capital)) { todo.delete(country.capital); done.push(country.capital); } else { const f = [...todo][0]; if (f === undefined) continue; todo.delete(f); done.push(f); }
    while (todo.size) {
      let ba = -1, bb = -1, bd = 1e9;
      for (const a of done) for (const b of todo) {
        const ta = town[a]!, tb = town[b]!, d = hypot(ta[0] - tb[0], ta[1] - tb[1]) * (realm.provinces[a].neighbors.includes(b) ? 1 : 2.5);
        if (d < bd) { bd = d; ba = a; bb = b; }
      }
      lay(town[ba], town[bb], true);
      todo.delete(bb); done.push(bb);
    }
  }
  // дороги через границу: между соседними провинциями разных стран, не все
  for (const p of realm.provinces) for (const q of p.neighbors) if (q > p.id && realm.provinces[q].country !== p.country && st.h2(p.id * 61 + q, 50) < 0.3) lay(town[p.id], town[q], false);
  for (const p of realm.provinces) if (port[p.id]) lay(town[p.id], port[p.id], true);

  // ---------- деревни и хозяйства ----------
  for (const p of realm.provinces) {
    const t = town[p.id];
    if (!t) continue;
    const country = realm.countries[p.country], cap = country.capital === p.id, rich = cap ? 1 : 0;
    const around = (salt: number, rMin: number, rMax: number, minRidge: number, r: number): Point | null => {
      for (let k = 0; k < 14; k++) {
        const a = st.h2(p.id * 17 + k, salt) * 6.283, d = rMin + st.h2(p.id * 17 + k, salt + 1) * (rMax - rMin), x = t[0] + Math.cos(a) * d, z = t[1] + Math.sin(a) * d * 0.85;
        if (inside(x, z) && realm.provinceAt(x, z) === p.id && D.at(x, z) > 0.7 && dS(x, z) > minRidge && dR(x, z) > 0.5 && free(x, z, r)) return [x, z];
      }
      return null;
    };
    for (let v = 0; v < (cap ? 3 : 2); v++) {
      const s = around(60 + v * 2, 1.6, 3.6, 1.7, 0.55);
      if (!s) continue;
      const far = hypot(s[0] - t[0], s[1] - t[1]) > 2.6;
      add('villages', (far ? 0 : rich ? 6 : 3) + Math.floor(st.h2(p.id, 70 + v) * 3), s[0], s[1], 0.85);
      lay(t, s, false);
    }
    for (let f = 0; f < 3; f++) {
      const level = Math.min(3, Math.floor(st.h2(p.id, 80 + f) * 3 + rich));
      const special = st.h2(p.id, 84 + f) < 0.18;
      // рудник и лесозаготовка у гор, остальное на равнине
      const mount = f === 0 ? around(90, 1.4, 4, 1.25, 0.5) : null;
      if (mount && dS(mount[0], mount[1]) < 2.6) { add('econ2', (st.h2(p.id, 91) < 0.6 ? 20 : 15) + (special ? 4 : level), mount[0], mount[1], 0.8); continue; }
      const s = around(100 + f * 2, 1.3, 3.2, 2.2, 0.6);
      if (!s) continue;
      const row = country.north < 0.45 && st.h2(p.id, 110 + f) < 0.5 ? 1 : st.h2(p.id, 110 + f) < 0.6 ? 0 : 2;
      add('econ2', row * 5 + (special ? 4 : level), s[0], s[1], 0.8);
      // поля рядом с хозяйством: пашня, посевы или пастбище
      const side = st.h2(p.id, 120 + f) < 0.5 ? -1 : 1, px = s[0] + side * 0.95, pz = s[1] + 0.15;
      if (D.at(px, pz) > 0.5 && dR(px, pz) > 0.4 && free(px, pz, 0.35)) {
        patches.push({ index: row === 2 ? 3 : Math.floor(st.h2(p.id, 130 + f) * 3), x: px, z: pz, scale: 0.5 });
        used.push([px, pz, 0.4]);
      }
    }
  }
  return { placements, roads, patches };
}
