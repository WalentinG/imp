// Геометрия сцены: 1440 × 900, поле — полотно 1440 × 778 между шапкой и нижней планкой.
import { H, W } from '../core/index.ts';

export const STAGE = { w: 1440, h: 900, head: 26, foot: 96 };
export const FIELD = { w: STAGE.w, h: STAGE.h - STAGE.head - STAGE.foot };
/** Шаг клеток: ряды сжаты, как на поле оригинала, — полки стоят зигзагом. */
export const DX = 86;
export const DY = 47;
const X0 = 54;
const Y0 = 92;

export interface Point { x: number; y: number }

/** Середина клетки на полотне: здесь стоят ноги полка. */
export const center = (cell: number): Point => {
  const c = cell % W, r = Math.floor(cell / W);
  return { x: X0 + (c + (r % 2) * 0.5) * DX, y: Y0 + r * DY };
};

/** Клетка под точкой полотна; −1 — мимо поля. */
export function cellUnder(x: number, y: number): number {
  let best = -1, near = (DX * 0.62) ** 2;
  const r0 = Math.round((y - Y0) / DY);
  for (let r = Math.max(0, r0 - 1); r <= Math.min(H - 1, r0 + 1); r++)
    for (let c = 0; c < W; c++) {
      const p = center(r * W + c);
      const d = (p.x - x) ** 2 + ((p.y - y) * 1.5) ** 2;
      if (d < near) [best, near] = [r * W + c, d];
    }
  return best;
}
