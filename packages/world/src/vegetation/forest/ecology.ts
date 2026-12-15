// Экологическая модель леса: «снимок» модели лесных окон без симуляции по годам.
// Для каждой точки считаются условия места (влажность, тепло) и возраст древостоя; из них выводится порода
// (закон минимума: порода растёт настолько хорошо, насколько позволяет худшее условие) и возраст дерева.
// Деревья ставятся от высоких к низким: каждое затеняет место под собой, и следующее проходит, только если
// света хватает его породе. Так получаются полог, второй ярус, подрост и окна.
// Обоснование и источники: документ проекта «Лесная экосистема — исследование и модель».

import { PX_PER_CELL, SPRITES, type SpriteSet } from '../../assets/sprites.js';
import type { Field, ForestField, Item, Planting } from '../../core/contracts.js';
import { type Ctx, pairIndex } from '../../core/context.js';
import { hypot } from '../../core/dmath.js';
import { ss } from '../../core/noise.js';
import { Occupied } from '../../core/occupancy.js';
import type { ForestEcoConfig, ForestPlacementConfig } from './config.js';

type Trap = [number, number, number, number];
export interface Species {
  id: string;
  /** Лист и столбец в нём; строка листа это возраст: подрост, молодое, взрослое, старое. */
  set: SpriteSet;
  col: number;
  conifer: boolean;
  /** Теневыносливость от 1 (светолюбивая) до 5 (растёт под пологом). */
  shade: number;
  /** Отклик на влажность и на тепло: ниже первой и выше четвёртой точки порода не растёт, между второй и третьей растёт лучше всего. */
  moisture: Trap;
  warmth: Trap;
  /** Место в смене пород: пионер заселяет открытое место, коренная порода приходит в зрелый лес. */
  role: 'pioneer' | 'mid' | 'climax';
}

// ВНИМАНИЕ: числа ниже это порядковые оценки по общим лесоводственным сведениям (какая порода теневыносливее,
// какая любит сырость). Таблицу шкал из статьи Niinemets и Valladares (2006) открыть не удалось; когда она будет,
// числа нужно сверить и заменить.
export const SPECIES: Species[] = [
  { id: 'oak', set: 'treeages2', col: 0, conifer: false, shade: 3, moisture: [0.2, 0.35, 0.7, 0.9], warmth: [0.35, 0.5, 1, 1.1], role: 'mid' },
  { id: 'beech', set: 'treeages2', col: 1, conifer: false, shade: 5, moisture: [0.3, 0.45, 0.75, 0.9], warmth: [0.3, 0.45, 0.9, 1.1], role: 'climax' },
  { id: 'birch', set: 'treeages2', col: 2, conifer: false, shade: 1, moisture: [0.1, 0.25, 0.85, 1.0], warmth: [0, 0.1, 0.9, 1.1], role: 'pioneer' },
  { id: 'linden', set: 'treeages2', col: 3, conifer: false, shade: 4, moisture: [0.3, 0.45, 0.75, 0.9], warmth: [0.4, 0.55, 1, 1.1], role: 'climax' },
  { id: 'maple', set: 'treeages2', col: 4, conifer: false, shade: 4, moisture: [0.3, 0.45, 0.8, 0.95], warmth: [0.3, 0.45, 0.95, 1.1], role: 'mid' },
  { id: 'willow', set: 'treeages2', col: 5, conifer: false, shade: 1, moisture: [0.7, 0.85, 1, 1.1], warmth: [0.2, 0.35, 1, 1.1], role: 'pioneer' },
  { id: 'hornbeam', set: 'treeages', col: 0, conifer: false, shade: 4, moisture: [0.25, 0.4, 0.75, 0.9], warmth: [0.45, 0.6, 1, 1.1], role: 'mid' },
  { id: 'ash', set: 'treeages', col: 1, conifer: false, shade: 3, moisture: [0.5, 0.65, 0.9, 1.0], warmth: [0.35, 0.5, 1, 1.1], role: 'mid' },
  { id: 'alder', set: 'treeages', col: 2, conifer: false, shade: 2, moisture: [0.65, 0.8, 1, 1.1], warmth: [0.2, 0.35, 1, 1.1], role: 'pioneer' },
  { id: 'fir', set: 'treeages', col: 3, conifer: true, shade: 5, moisture: [0.4, 0.55, 0.85, 0.95], warmth: [0.1, 0.2, 0.6, 0.75], role: 'climax' },
  { id: 'larch', set: 'treeages', col: 4, conifer: true, shade: 1, moisture: [0.2, 0.35, 0.75, 0.9], warmth: [-0.1, 0, 0.4, 0.55], role: 'pioneer' },
  { id: 'pine', set: 'treeages', col: 5, conifer: true, shade: 1, moisture: [-0.1, 0, 0.35, 0.55], warmth: [-0.1, 0, 0.8, 1.0], role: 'pioneer' },
];
// сколько света нужно породе по теневыносливости 1…5
const LIGHT_MIN = [0.5, 0.36, 0.22, 0.12, 0.06];

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const trap = (v: number, t: Trap): number => (v <= t[0] || v >= t[3] ? 0 : v < t[1] ? (v - t[0]) / (t[1] - t[0]) : v > t[2] ? (t[3] - v) / (t[3] - t[2]) : 1);

/** Условия места и возраст древостоя в точке. Те же числа показывает отладка лаборатории. */
export interface Site { moisture: number; warmth: number; standAge: number }

export function makeSite(c: Ctx, E: ForestEcoConfig, field: ForestField, coldShift: Field): (x: number, z: number) => Site {
  const st = c.stream('forest-eco');
  return (x, z) => {
    const s = field.sample(x, z);
    // влажность: у реки и в низине сыро, на склонах гор сухо
    const moisture = clamp01(0.5 + 0.4 * ss(1, 0.15, s.riverDist) - 0.3 * ss(0.45, 1.0, s.height) + (st.fbm2(x * 0.35 + 9, z * 0.35 + 4) - 0.5) * 0.7);
    // тепло: падает с высотой и к северу
    const warmth = clamp01(0.85 - 0.8 * ss(0.4, 1.2, s.height) - coldShift(x, z) * 0.6 + (st.fbm2(x * 0.2, z * 0.2 + 30) - 0.5) * 0.2);
    // возраст древостоя: крупные участки разного возраста, окна после гибели старых деревьев, опушки моложе
    let standAge = clamp01(st.fbm2(x * 0.22 + 50, z * 0.22 + 70) * 1.5 - 0.2 + E.ageShift);
    if (st.fbm2(x * 1.1 + 5, z * 1.1 + 80) > E.gapLevel) standAge *= 0.3;
    if (s.density < 0.25) standAge *= 0.7;
    return { moisture, warmth, standAge };
  };
}

interface Cand { i: number; x: number; z: number; set: SpriteSet; index: number; scale: number; r: number; h: number; shade: number; density: number; species: string; age: number }

export function placeEcoForest(c: Ctx, E: ForestEcoConfig, P: Pick<ForestPlacementConfig, 'treeScale'>, field: ForestField, coldShift: Field): Planting {
  const { cols, rows, area } = c;
  const st = c.stream('forest-eco'), site = makeSite(c, E, field, coldShift), base = P.treeScale[pairIndex(c.kind)] * E.scale;
  const cand: Cand[] = [];
  for (let i = 0; i < Math.round(E.attempts * area); i++) {
    const x = st.h2(i, 1) * cols, z = st.h2(i, 2) * rows, s = field.sample(x, z);
    if (s.density <= E.minDensity || st.h2(i, 3) > s.density * 1.5) continue;
    const q = site(x, z);
    // состав: пригодность места × место породы в смене пород
    let sum = 0;
    const w = SPECIES.map((sp) => {
      const fit = Math.min(trap(q.moisture, sp.moisture), trap(q.warmth, sp.warmth));
      const role = sp.role === 'pioneer' ? 1.15 - q.standAge : sp.role === 'climax' ? 0.25 + q.standAge : 0.75;
      const v = fit * fit * role;
      sum += v;
      return v;
    });
    if (sum <= 0) continue; // ни одной породе место не подходит: естественная прогалина
    let u = st.h2(i, 4) * sum, k = 0;
    while (k < w.length - 1 && u >= w[k]) { u -= w[k]; k++; }
    const sp = SPECIES[k], fit = Math.sqrt(w[k] / (sp.role === 'pioneer' ? 1.15 - q.standAge : sp.role === 'climax' ? 0.25 + q.standAge : 0.75));
    // возраст дерева: около возраста древостоя; часть деревьев это подрост под пологом
    let age = clamp01(q.standAge + (st.h2(i, 5) - 0.5) * 0.5);
    if (st.h2(i, 6) < E.regeneration) age *= 0.35;
    const row = age < 0.18 ? 0 : age < 0.42 ? 1 : age < 0.78 ? 2 : 3, index = row * 6 + sp.col, t = SPRITES[sp.set][index];
    // на хорошем месте дерево крупнее
    // и деревья одного возраста разного роста; изредка попадается великан
    const scale = base * (0.85 + 0.3 * fit) * (1 - E.sizeVariety / 2 + E.sizeVariety * st.h2(i, 7)) * (st.h2(i, 8) > 0.94 ? 1.12 : 1);
    cand.push({ i, x, z, set: sp.set, index, scale, r: (t[3] / PX_PER_CELL) * scale * 0.5, h: (t[6] / PX_PER_CELL) * scale, shade: sp.shade, density: s.density, species: sp.id, age });
  }
  // от высоких к низким: высокие занимают свет первыми
  cand.sort((a, b) => b.h - a.h || a.i - b.i);
  const W = cols + 2, cells: Cand[][] = [];
  for (let n = 0; n < W * (rows + 2); n++) cells.push([]);
  const occupied = new Occupied(cols, rows), items: Item[] = [];
  for (const t of cand) {
    const cx = Math.floor(t.x) + 1, cz = Math.floor(t.z) + 1, gap = E.overlap - 0.07 * t.shade;
    let light = 1, ok = true;
    for (let j = cz - 1; j <= cz + 1 && ok; j++) for (let i = cx - 1; i <= cx + 1 && ok; i++) for (const o of cells[j * W + i]) {
      const d = hypot(t.x - o.x, (t.z - o.z) * 1.5);
      if (d < (t.r + o.r) * gap) { ok = false; break; }
      if (d < o.r * 0.9 && o.h > t.h) light *= 1 - E.crownDensity;
    }
    if (!ok || light < LIGHT_MIN[t.shade - 1]) continue;
    cells[cz * W + cx].push(t);
    // прореживание: место дерева остаётся пустым, соседи его не занимают
    if (E.keep < 1 && st.h2(t.i, 9) >= E.keep) continue;
    occupied.add(t.x, t.z, 0.1);
    items.push({ set: t.set, index: t.index, x: t.x, z: t.z, scale: t.scale, role: 'plant', layer: 9, density: t.density, asset: `${t.set}/${t.index}`, species: t.species, treeAge: t.age });
  }
  return { items, occupied };
}
