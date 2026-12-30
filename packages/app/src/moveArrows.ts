// Стрелы на карте: куда войско пойдёт в конце хода. Золотая — переход к своим, красная — атака, морем — пунктир. Прошлые бои стрел не рисуют (`battleMarks.ts`).
import type { Mark } from './draftMarks.ts';
import { around, type Point } from './forceOrders.ts';

/** Толстая стрела с лёгким изгибом; морем — пунктиром. Остриё не доходит до цели на `gap`: там стоит фигура; `start` — отступ от начала. */
export function arrow([ax, ay]: Pair, [bx, by]: Pair, k: number, color: string, sea: boolean, gap = 17, start = 0): string {
  const far = Math.hypot(bx - ax, by - ay);
  if (far < (gap + start + 17) * k) return '';
  const [mx, my] = [(ax + bx) / 2 - (by - ay) * 0.14, (ay + by) / 2 + (bx - ax) * 0.14];
  // Остриё — по касательной к изгибу.
  const turn = Math.hypot(bx - mx, by - my);
  const [ux, uy] = [(bx - mx) / turn, (by - my) / turn];
  const [tx, ty] = [bx - ux * gap * k, by - uy * gap * k];
  const [nx, ny] = [tx - ux * 13 * k, ty - uy * 13 * k];
  // Начало — от края города, чтобы не лечь на него и на фигуры.
  const lead = Math.hypot(mx - ax, my - ay);
  const [sx, sy] = [ax + ((mx - ax) / lead) * start * k, ay + ((my - ay) / lead) * start * k];
  const line = (stroke: string, width: number): string => `<path d="M${sx} ${sy}Q${mx} ${my} ${nx} ${ny}" fill="none" stroke="${stroke}" stroke-width="${width * k}"${sea ? ` stroke-dasharray="${9 * k} ${6 * k}"` : ' stroke-linecap="round"'}/>`;
  const head = `<path d="M${tx} ${ty}L${nx - uy * 9 * k} ${ny + ux * 9 * k}L${nx + uy * 9 * k} ${ny - ux * 9 * k}Z" fill="${color}" stroke="#fff8e4" stroke-width="${1.6 * k}" stroke-linejoin="round"/>`;
  return `<g class="app-move">${line('#fff8e4', 8)}${line(color, 5)}${head}</g>`;
}
type Pair = readonly [number, number];

/** Стрелы приказов полкам черновика; `center` — середина клетки на рисунке. */
export const drawMoves = (orders: readonly Mark[], k: number, center: (at: Point) => Pair, round = 0): string =>
  orders.filter(({ key, from, to }) => key === 'regiments' && (from.x !== to.x || from.y !== to.y))
    .map(({ from, to, sign, sea }) => arrow(center({ ...from, x: around(from.x, to.x, round) }), center(to), k, sign === 'attack' ? '#c22d1f' : '#d99a26', !!sea, 24, 22)).join('');
