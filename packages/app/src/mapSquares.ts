// Подсветка клеток ровным квадратом: тонкая линия одной толщины при любом масштабе. Клетки рядом — одна фигура без внутренних линий.
import type { Point } from './forceOrders.ts';

/** Внешний край клеток: отрезки по сторонам, где соседа из того же набора нет. Клетки кладкой: нечётный ряд сдвинут на полклетки. */
export function squares(cells: readonly Point[], s: number): string {
  // По половинам клетки: сверху и снизу у клетки по два соседа.
  const halves = new Set(cells.flatMap(({ x, y }) => [`${2 * x + (y & 1)},${y}`, `${2 * x + (y & 1) + 1},${y}`]));
  const has = (a: number, y: number): boolean => halves.has(`${a},${y}`);
  const h = s / 2;
  return cells.map(({ x, y }) => {
    const a = 2 * x + (y & 1);
    const [left, top] = [a * h, y * s];
    let d = '';
    for (const i of [0, 1]) {
      if (!has(a + i, y - 1)) d += `M${left + i * h} ${top}h${h}`;
      if (!has(a + i, y + 1)) d += `M${left + i * h} ${top + s}h${h}`;
    }
    if (!has(a - 1, y)) d += `M${left} ${top}v${s}`;
    if (!has(a + 2, y)) d += `M${left + s} ${top}v${s}`;
    return d;
  }).join('');
}

const area = (cells: readonly Point[], s: number): string => cells.map(({ x, y }) => `M${(x + (y & 1) / 2) * s} ${y * s}h${s}v${s}h${-s}z`).join('');

export interface Look {
  readonly color?: string;
  /** Плотность линии и заливки. */
  readonly line?: number;
  readonly fill?: number;
}

/** Квадрат с тонкой линией: светлая поверх тёмной тени, чтобы читалась и на лесу, и на пашне. */
export function squareMark(cells: readonly Point[], name: string, s: number, { color = '#fffbe8', line = 1, fill = 0 }: Look = {}): string {
  if (!cells.length) return '';
  const d = squares(cells, s);
  const stroke = (tone: string, width: number, opacity: number): string => `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${width}" stroke-opacity="${+opacity.toFixed(2)}" stroke-linecap="square" vector-effect="non-scaling-stroke"/>`;
  return `<g class="${name}">${fill ? `<path d="${area(cells, s)}" fill="${color}" fill-opacity="${fill}"/>` : ''}${stroke('#1c1710', 2.6, 0.45 * line)}${stroke(color, 1.2, line)}</g>`;
}
