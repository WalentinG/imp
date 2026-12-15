// Общий набор для сцен по чертежу: из данных в точках кадра 1536×1024 собирает то, что нужно этапам генератора.
// Сцена town написана раньше и держит свои функции в town.ts (её расположение закреплено тестом как benchmark);
// новые сцены описываются только данными и собираются здесь.
//
// Точка кадра (px, py) это точка земли x = px / 102,4, z = py / 73,14 + высота земли:
// камера смотрит под 45°, и всё, что выше уровня моря, на экране сдвинуто вверх на свою высоту.

import { PX_PER_CELL, SPRITES, type SpriteSet } from '../assets/sprites.js';
import type { DeepPartial, WorldConfig } from '../core/config.js';
import type { Built, Field, Patch, Point, Polyline, Pond, Settlement } from '../core/contracts.js';
import { hypot } from '../core/dmath.js';
import { ss, type Noise } from '../core/noise.js';

/** То, что сцена по чертежу отдаёт этапам генератора. */
export interface Blueprint {
  /** Расстояние до контура суши в клетках: плюс внутри, минус снаружи. */
  land(x: number, z: number): number;
  beach: Field;
  gentle: Field;
  ridges: Polyline[];
  rivers: Polyline[];
  /** Лесная область в точке: сила от 0 до 1 и доля хвойных. */
  forest(n: Noise, x: number, z: number): { region: number; conifer: number };
  settle(): Settlement;
  /** Отличия настроек сцены от настроек по умолчанию. */
  config: DeepPartial<WorldConfig>;
  /** Какими накладками рисовать горы. Модели рельефа и леса задаются в config. */
  mountains: 'typed' | 'classic';
}

type XY = readonly [number, number];
/** Данные сцены в точках кадра. */
export interface BlueprintData {
  /** Контур суши; за край кадра суша уходит точками вне кадра. */
  land: XY[];
  /** Пляжи и пологие участки берега: [px, py, радиус в клетках]. На пологих участках движок не ставит береговые скалы. */
  beach: readonly (readonly [number, number, number])[];
  gentle: readonly (readonly [number, number, number])[];
  /** Хребты и реки: точки и типичная высота земли вдоль линии. */
  ridges: readonly { line: XY[]; lift: number }[];
  rivers: readonly { line: XY[]; lift: number }[];
  /** Лесные области: [px, py, полуось по x, по y, плотность, доля хвойных]. */
  forest: readonly (readonly [number, number, number, number, number, number])[];
  clearings: readonly (readonly [number, number, number, number])[];
  /** Объекты: [набор, номер, px, py, масштаб, занимает ли место, высота земли (по умолчанию равнина)]. */
  built: readonly (readonly [SpriteSet, number, number, number, number, boolean, number?])[];
  /** Плоские пятна земли: [номер в groundpatch, px, py, масштаб, высота земли]. */
  patches: readonly (readonly [number, number, number, number, number])[];
  roads: readonly XY[][];
  /** Пруды: [px, py, полуоси]. */
  ponds: readonly (readonly [number, number, number, number])[];
  config: DeepPartial<WorldConfig>;
  mountains: 'typed' | 'classic';
}

// масштаб общий для всех сцен: 102,4 точки на клетку по горизонтали, 73,14 по вертикали
const KX = 15 / 1536, KZ = 14 / 1024;
/** Типичная высота равнины в клетках. */
export const PLAIN = 0.5;

/**
 * Собирает сцену из данных. base вкладывает в неё готовую сцену со сдвигом в точках кадра: её хребты, реки, лес,
 * объекты, дороги и пруды переносятся как есть; контур суши у новой сцены свой.
 */
export function makeBlueprint(d: BlueprintData, base?: { bp: Blueprint; px: number; py: number }): Blueprint {
  const bx = base ? base.px * KX : 0, bz = base ? base.py * KZ : 0;
  const shift = (L: Polyline[]): Polyline[] => L.map((l) => l.map((p): Point => [p[0] + bx, p[1] + bz]));
  const line = (a: readonly XY[], lift: number): Polyline => a.map((p): Point => [p[0] * KX, p[1] * KZ + lift]);
  const LAND = line(d.land, 0);
  const land = (x: number, z: number): number => {
    let m = 1e9, inside = false;
    for (let i = 0, j = LAND.length - 1; i < LAND.length; j = i++) {
      const a = LAND[j], b = LAND[i], vx = b[0] - a[0], vz = b[1] - a[1];
      let t = ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz);
      t = Math.max(0, Math.min(1, t));
      const dd = hypot(x - a[0] - vx * t, z - a[1] - vz * t);
      if (dd < m) m = dd;
      if ((a[1] > z) !== (b[1] > z) && x < a[0] + ((z - a[1]) / (b[1] - a[1])) * vx) inside = !inside;
    }
    return inside ? m : -m;
  };
  const blob = (list: readonly (readonly [number, number, number])[]): Field => {
    const B = list.map((b) => [b[0] * KX, b[1] * KZ + 0.08, b[2]] as const);
    return (x, z) => {
      let v = 0;
      for (const b of B) v = Math.max(v, ss(b[2], b[2] * 0.55, hypot(x - b[0], z - b[1])));
      return v;
    };
  };
  const FOREST = d.forest.map((f) => [f[0] * KX, f[1] * KZ + PLAIN, f[2] * KX, f[3] * KZ, f[4], f[5]] as const);
  const CLEAR = d.clearings.map((f) => [f[0] * KX, f[1] * KZ + PLAIN, f[2] * KX, f[3] * KZ] as const);
  const forest = (n: Noise, x: number, z: number): { region: number; conifer: number } => {
    const w = (n.fbm2(x * 1.3 + 61, z * 1.3 + 17) - 0.5) * 0.5 + (n.fbm2(x * 3.7 + 5, z * 3.7 + 90) - 0.5) * 0.25;
    let reg = 0, cs = 0, cw = 0;
    for (const f of FOREST) {
      const q = hypot((x - f[0]) / f[2], (z - f[1]) / f[3]);
      if (q > 1.5) continue;
      const v = ss(1.12, 0.72, q + w) * f[4];
      if (v > reg) reg = v;
      cs += v * f[5];
      cw += v;
    }
    for (const f of CLEAR) reg *= ss(0.75, 1.15, hypot((x - f[0]) / f[2], (z - f[1]) / f[3]) + w * 0.6);
    return { region: reg, conifer: cw > 0 ? cs / cw : 0 };
  };
  const ponds: Pond[] = d.ponds.map((p) => ({ x: p[0] * KX, z: p[1] * KZ + 0.36, rx: p[2] * KX, rz: p[3] * KZ }));
  const settle = (): Settlement => {
    const placements: Built[] = d.built.map(([set, index, px, py, scale, solid, lift]) => ({
      set, index, x: px * KX, z: py * KZ + (lift ?? PLAIN), scale, width: (SPRITES[set][index][3] / PX_PER_CELL) * scale, solid,
    }));
    const patches: Patch[] = d.patches.map(([index, px, py, scale, lift]) => ({ index, x: px * KX, z: py * KZ + lift, scale }));
    return { placements, patches, roads: d.roads.map((r) => line(r, PLAIN)), ponds };
  };
  if (!base) {
    return {
      land, beach: blob(d.beach), gentle: blob(d.gentle),
      ridges: d.ridges.map((r) => line(r.line, r.lift)), rivers: d.rivers.map((r) => line(r.line, r.lift)),
      forest, settle, config: d.config, mountains: d.mountains,
    };
  }
  const B = base.bp, ownBeach = blob(d.beach), ownGentle = blob(d.gentle);
  return {
    land,
    beach: (x, z) => Math.max(ownBeach(x, z), B.beach(x - bx, z - bz)),
    gentle: (x, z) => Math.max(ownGentle(x, z), B.gentle(x - bx, z - bz)),
    ridges: [...shift(B.ridges), ...d.ridges.map((r) => line(r.line, r.lift))],
    rivers: [...shift(B.rivers), ...d.rivers.map((r) => line(r.line, r.lift))],
    forest: (n, x, z) => {
      const a = forest(n, x, z), b = B.forest(n, x - bx, z - bz);
      return a.region >= b.region ? a : b;
    },
    settle: () => {
      const a = settle(), b = B.settle();
      return {
        placements: [...b.placements.map((p) => ({ ...p, x: p.x + bx, z: p.z + bz })), ...a.placements],
        patches: [...(b.patches ?? []).map((p) => ({ ...p, x: p.x + bx, z: p.z + bz })), ...(a.patches ?? [])],
        roads: [...shift(b.roads), ...a.roads],
        ponds: [...(b.ponds ?? []).map((p) => ({ ...p, x: p.x + bx, z: p.z + bz })), ...(a.ponds ?? [])],
      };
    },
    config: d.config, mountains: d.mountains,
  };
}
