// Поле боя: местность по номеру, стена форта, зоны расстановки.
import type { GunKind } from '@imp/rules/content';
import { cellAt, col, distance, neighbors, row } from './hex.ts';
import { stream } from './rng.ts';
import type { Ground, Land, Side } from './types.ts';

export const W = 16;
export const H = 15;
/** Сколько колонок от своего края можно занять при расстановке. */
export const ZONE = 3;
/** Прочность стены по уровню форта: каменную тяжёлая артиллерия пробивает за пять-шесть попаданий, лёгкой нужно вдвое больше. */
export const WALL_HP: Readonly<Record<number, number>> = { 1: 72, 2: 120, 3: 168 };

export interface FieldPlan {
  readonly land: Land;
  readonly fort: number;
  readonly guns: GunKind;
  readonly seed: number;
}

export interface Field {
  readonly w: number;
  readonly h: number;
  readonly ground: Ground[];
  readonly wall: number;
  readonly wallHp: number[];
  /** Клетки пушек форта, сверху вниз. */
  readonly gunCells: number[];
}

/** Пятна местности: лес и холмы меняют бой, пашня — только вид. */
const PATCHES: Readonly<Record<Land, readonly (readonly [Ground, number, number])[]>> = {
  plain: [['crops', 2, 4], ['woods', 1, 2]],
  woods: [['woods', 5, 5], ['crops', 1, 3]],
  hills: [['hill', 4, 4], ['woods', 2, 3]],
  crops: [['crops', 5, 6], ['woods', 1, 2], ['hill', 1, 2]],
};

export function makeField(plan: FieldPlan): Field {
  const w = W, h = H;
  const rnd = stream(plan.seed);
  const ground: Ground[] = new Array<Ground>(w * h).fill('open');
  const wall = plan.fort ? w - 6 : -1;
  const right = plan.fort ? wall - 1 : w - 1;
  for (const [kind, count, size] of PATCHES[plan.land])
    for (let i = 0; i < count; i++) {
      // Лес и холмы — только между армиями: в зоне расстановки они бы решали бой до первого хода.
      const lo = kind === 'crops' ? 0 : ZONE, hi = kind === 'crops' ? right : right - (plan.fort ? 1 : ZONE);
      if (hi < lo) continue;
      let cell = cellAt(w, lo + rnd(hi - lo + 1), rnd(h));
      for (let n = 0; n < size; n++) {
        if (ground[cell] === 'open') ground[cell] = kind;
        const next = neighbors(w, h, cell).filter((x) => col(w, x) >= lo && col(w, x) <= hi);
        if (!next.length) break;
        cell = next[rnd(next.length)]!;
      }
    }
  const wallHp = new Array<number>(w * h).fill(0);
  const gunCells: number[] = [];
  if (plan.fort) {
    for (let r = 0; r < h; r++) {
      ground[cellAt(w, wall, r)] = 'wall';
      wallHp[cellAt(w, wall, r)] = WALL_HP[plan.fort]!;
      for (let c = wall + 1; c < w; c++) ground[cellAt(w, c, r)] = 'open';
    }
    for (let i = 0; i < plan.fort; i++) gunCells.push(cellAt(w, wall, Math.floor(((i + 0.5) * h) / plan.fort)));
  }
  return { w, h, ground, wall, wallHp, gunCells };
}

/** Где сторона может стоять до боя. */
export function zone(field: Pick<Field, 'w' | 'h' | 'wall' | 'ground'>, side: Side): number[] {
  const out: number[] = [];
  for (let cell = 0; cell < field.w * field.h; cell++) {
    const c = col(field.w, cell);
    const inside = side === 0 ? c < ZONE : field.wall >= 0 ? c > field.wall && c <= field.wall + ZONE + 1 : c >= field.w - ZONE;
    if (inside && field.ground[cell] !== 'wall') out.push(cell);
  }
  return out;
}

export { cellAt, col, distance, neighbors, row };
