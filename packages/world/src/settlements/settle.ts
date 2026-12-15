// Этап settlement (слои 11–14): столица у реки, порт у устья, поля, деревня, хутор, башня, рудник, дороги, корабли.
// Номера спрайтов расписаны в README проекта («Номера объектов по группам»).

import { PX_PER_CELL, SPRITES, type SpriteSet } from '../assets/sprites.js';
import { stage } from '../core/config.js';
import type { Built, Point, Polyline, Settlement, ShoreField } from '../core/contracts.js';
import type { Ctx } from '../core/context.js';
import { cos, hypot, sin } from '../core/dmath.js';
import { distToLines } from '../core/lines.js';
import { blueprintOf } from '../blueprint/index.js';
import { settleRealm } from './realm.js';

export function settle(c: Ctx, D: ShoreField, ridges: readonly Polyline[], rivers: readonly Polyline[]): Settlement {
  const { cols, rows, rnd } = c;
  const placements: Built[] = [];
  const roads: Polyline[] = [];
  const done: Settlement = { placements, roads };
  // без реки расселение не строится
  if (!rivers.length) return done;
  const R = rivers[0], n = R.length;
  const add = (set: SpriteSet, index: number, x: number, z: number, scale: number): void => {
    placements.push({ set, index, x, z, scale, width: (SPRITES[set][index][3] / PX_PER_CELL) * scale, solid: set === 'towns' || set === 'econ' || set === 'harbor' });
  };
  const rv: Point[] = [];
  rivers.forEach((r) => r.forEach((p) => rv.push(p)));
  const dR = (x: number, z: number): number => {
    let m = 99;
    for (const p of rv) {
      const d = hypot(x - p[0], z - p[1]);
      if (d < m) m = d;
    }
    return m;
  };
  const dS = (x: number, z: number): number => distToLines(ridges, x, z);
  // занятые места: [x, z, радиус]
  const used: [number, number, number][] = [];
  const ok = (x: number, z: number, r: number, minD: number): boolean =>
    x > 1 && z > 1.2 && x < cols - 1 && z < rows - 1 && D.at(x, z) > minD && dR(x, z) > 0.55 && dS(x, z) > 2 && !used.some((u) => hypot(x - u[0], z - u[1]) < r + u[2]);
  const take = (x: number, z: number, r: number): void => {
    used.push([x, z, r]);
  };

  // столица: у середины первой реки, на ровном месте в стороне от хребта; рядом мост
  const ci = Math.floor(n * 0.5);
  let cap: Point | null = null;
  for (let t = 0; t < n && !cap; t++) {
    const i = Math.max(1, Math.min(n - 2, ci + (t % 2 ? 1 : -1) * Math.ceil(t / 2))), p = R[i];
    const tx = R[i + 1][0] - R[i - 1][0], tz = R[i + 1][1] - R[i - 1][1], l = hypot(tx, tz) || 1;
    for (const sd of [1, -1]) {
      const x = p[0] - (tz / l) * 1.35 * sd, z = p[1] + (tx / l) * 1.35 * sd;
      if (D.at(x, z) > 1.3 && dS(x, z) > 2.4 && x > 2 && x < cols - 2 && z > 2) {
        cap = [x, z + 0.5];
        add('harbor', 10, p[0], p[1] + 0.12, 0.7);
        break;
      }
    }
  }
  if (!cap) return done;
  add('towns', 0, cap[0], cap[1], 1.3);
  take(cap[0], cap[1] - 0.5, 1.5);

  // порт: у устья, на кромке берега
  let pc: Point | null = null;
  for (let i = n - 1; i > 0; i--) {
    if (D.at(R[i][0], R[i][1]) > 0.3) {
      const p = R[i], tx = R[i][0] - R[i - 1][0], tz = R[i][1] - R[i - 1][1], l = hypot(tx, tz) || 1;
      for (const sd of [1, -1]) {
        const x = p[0] - (tz / l) * sd, z = p[1] + (tx / l) * sd, s = D.at(x, z);
        if (s > 0.12 && s < 0.7) {
          pc = [x, z];
          break;
        }
      }
      break;
    }
  }
  if (pc) {
    const P = pc;
    const e = 0.3, gx = D.at(P[0] + e, P[1]) - D.at(P[0] - e, P[1]), gz = D.at(P[0], P[1] + e) - D.at(P[0], P[1] - e), gl = hypot(gx, gz) || 1;
    // (sx, sz) смотрит в море; q(a, b): a клеток в сторону моря, b вдоль берега
    const sx = -gx / gl, sz = -gz / gl, s0 = D.at(P[0], P[1]);
    const q = (a: number, b: number): Point => [P[0] + sx * a - sz * b, P[1] + sz * a + sx * b];
    let v = q(s0 - 0.02, 0); add('harbor', 0, v[0], v[1], 1);          // набережная на кромке
    v = q(s0 + 0.45, -0.3); add('harbor', 2, v[0], v[1], 0.9);          // пирс
    v = q(s0 + 0.45, 0.8); add('harbor', 3, v[0], v[1], 0.9);           // пирс с краном
    v = q(s0 + 0.9, 0.3); add('harbor', 5, v[0], v[1], 0.9);            // лодки
    v = q(-0.5, 0.6); add('harbor', 4, v[0], v[1], 1);                  // склад
    v = q(-0.6, -0.6); add('econ', 13, v[0], v[1], 0.9);                // склад
    v = q(-1.1, 0); add('harbor', 6, v[0], v[1], 0.85);                 // городской дом
    v = q(-0.9, 1.3); add('harbor', 7, v[0], v[1], 0.8);                // городской дом
    v = q(-0.3, -1.3); add('econ', 14, v[0], v[1], 1);                  // рыбацкая хижина
    take(P[0], P[1], 1.6);
    v = q(s0 + 2.3, -0.8); add('ships', 3, v[0], v[1], 1.25);           // галеон на рейде
    roads.push([[cap[0] - 0.4, cap[1] + 0.2], [(cap[0] + P[0]) / 2 + 0.3, (cap[1] + P[1]) / 2 - 0.2], q(-0.5, 0)]);
  }

  // поля, мельницы и скот по кругу от столицы
  const farm: [SpriteSet, number][] = [['econ', 0], ['econ', 8], ['econ', 2], ['econ', 5], ['econ', 9], ['econ', 15], ['econ', 6], ['econ', 1], ['econ', 8]];
  let fi = 0;
  for (let t = 0; t < 160 && fi < farm.length; t++) {
    const a = rnd(t, 60) * 6.283, r = 1.9 + rnd(t, 61) * 1.8, x = cap[0] + cos(a) * r, z = cap[1] - 0.4 + sin(a) * r * 0.8;
    if (!ok(x, z, 0.5, 0.8)) continue;
    add(farm[fi][0], farm[fi][1], x, z, 1);
    take(x, z, 0.55);
    fi++;
  }

  // самая далёкая от занятых мест точка суши, не ближе minD к берегу и не дальше maxS
  const far = (minD: number, maxS: number, key: number): Point | null => {
    let b: Point | null = null, bd = 0;
    for (let t = 0; t < 220; t++) {
      const x = 1.5 + rnd(t, key) * (cols - 3), z = 2 + rnd(t, key + 1) * (rows - 3.5), s = D.at(x, z);
      if (!ok(x, z, 0.8, minD) || s > maxS) continue;
      const d = Math.min.apply(null, used.map((u) => hypot(x - u[0], z - u[1])));
      if (d > bd) {
        bd = d;
        b = [x, z];
      }
    }
    return b;
  };
  let v = far(1, 99, 62);
  if (v) { // деревня с мельницей и фермой, дорога к столице
    add('towns', 2, v[0], v[1], 0.9);
    take(v[0], v[1], 1);
    add('econ', 8, v[0] + 0.9, v[1] - 0.5, 1);
    add('econ', 9, v[0] - 0.9, v[1] + 0.4, 0.9);
    roads.push([[cap[0] + 0.5, cap[1] + 0.2], [(cap[0] + v[0]) / 2, (cap[1] + v[1]) / 2 + 0.4], v]);
  }
  v = far(0.9, 99, 64);
  if (v) { // хутор со стогами
    add('towns', 3, v[0], v[1], 0.95);
    take(v[0], v[1], 0.8);
    add('econ', 15, v[0] + 0.6, v[1] + 0.4, 0.8);
  }
  v = far(0.25, 0.6, 66);
  if (v) { // башня на берегу
    add('towns', 6, v[0], v[1], 0.9);
    take(v[0], v[1], 0.6);
  }
  // рудник в предгорьях под серединой первого хребта, дорога к столице
  if (ridges.length) {
    const L = ridges[0], m = L[Math.floor(L.length / 2)];
    for (let t = 0; t < 14; t++) {
      const x = m[0] + (rnd(t, 70) - 0.5) * 4, z = m[1] + 2.5 + rnd(t, 71) * 0.8;
      if (D.at(x, z) > 0.6 && dR(x, z) > 0.8) {
        add('towns', 7, x, z, 1.05);
        take(x, z, 0.8);
        roads.push([[cap[0] + 0.3, cap[1] - 0.9], [(cap[0] + x) / 2 + 0.3, (cap[1] + z) / 2], [x - 0.3, z + 0.2]]);
        break;
      }
    }
  }
  // второй корабль в открытом море
  for (let t = 0; t < 80; t++) {
    const x = 1 + rnd(t, 72) * (cols - 2), z = 1 + rnd(t, 73) * (rows - 2);
    if (D.at(x, z) < -1.4) {
      add('ships', 6, x, z, 0.9);
      break;
    }
  }
  return done;
}

export const settlementStage = stage({
  name: 'settlement',
  deps: ['coast', 'ridges', 'rivers', 'realm'],
  params: (o) => ({ seed: o.seed, kind: o.kind }),
  run: (i, _p, c) => (blueprintOf(c.kind) ? blueprintOf(c.kind)!.settle() : i.realm.countries.length ? settleRealm(c, i.realm, i.coast, i.ridges, i.rivers) : settle(c, i.coast.shore, i.ridges, i.rivers)),
});
