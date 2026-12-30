// Стрелы на карте. Приказ войску — шевроны «шаг строя», только в военном режиме (`Marks.war`): золотые — переход к своим, красные — атака, морем — через один. Толстая стрела — чужой высадке (`landingMarks.ts`). Прошлые бои стрел не рисуют (`battleMarks.ts`).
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

const CHEVRON = 'M-6 -9L4 0L-6 9L-1.5 9L8.5 0L-1.5 -9Z';

/** «Шаг строя»: уголки вдоль плавной дуги, к цели крупнее и плотнее цветом; морем — через один. От начала отступ 22, до цели 26: там город и фигуры; имя под городом обходит. */
export function chevrons([ax, ay]: Pair, [bx, by]: Pair, k: number, color: string, sea: boolean): string {
  const [mx, my] = [(ax + bx) / 2 - (by - ay) * 0.14, (ay + by) / 2 + (bx - ax) * 0.14];
  const at = (t: number): Pair => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by];
  const far = (p: Pair, q: Pair): number => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const all = Array.from({ length: 201 }, (_, i) => at(i / 200));
  // Под городом его имя: дуга вниз начинается ниже подписи, дуга снизу кончается под ней.
  const named = ([x, y]: Pair, [tx, ty]: Pair): boolean => Math.abs(x - tx) < 32 * k && y - ty > 26 * k && y - ty < 50 * k;
  const [first, last] = [all.length - [...all].reverse().findIndex((p) => far(p, all[0]!) < 22 * k || named(p, all[0]!)), all.findIndex((p) => far(p, all[200]!) < 26 * k || named(p, all[200]!))];
  const pts = all.slice(first, last);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + far(pts[i]!, pts[i - 1]!));
  const total = len.at(-1)!;
  if (pts.length < 2 || total < 30 * k) return '';
  const step = (sea ? 23 : 11.5) * k;
  const n = Math.floor(total / step);
  const marks = Array.from({ length: n + 1 }, (_, j) => {
    const i = Math.max(0, len.findIndex((v) => v >= total - (n - j) * step));
    const [[x, y], a, b] = [pts[i]!, pts[Math.max(0, i - 2)]!, pts[Math.min(pts.length - 1, i + 2)]!];
    const t = j / n;
    const turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${((0.65 + 0.5 * t) * k).toFixed(3)})" d="${CHEVRON}" fill-opacity="${(0.5 + 0.5 * t).toFixed(2)}"/>`;
  });
  return `<g class="app-move" fill="${color}" stroke="#1c1710" stroke-width="1.5" stroke-linejoin="round">${marks.join('')}</g>`;
}

/** Приказы полкам черновика — шевронами: красные — атака, золотые — переход; `center` — середина клетки на рисунке. */
export const drawMoves = (orders: readonly Mark[], k: number, center: (at: Point) => Pair, round = 0): string =>
  orders.filter(({ key, from, to }) => key === 'regiments' && (from.x !== to.x || from.y !== to.y))
    .map(({ from, to, sign, sea }) => chevrons(center({ ...from, x: around(from.x, to.x, round) }), center(to), k, sign === 'attack' ? '#d32a18' : '#f0b429', !!sea)).join('');
