// Земля стран контурами SVG для карты «Стран»: по владельцам, границам областей и середине. DOM здесь нет.
import type { Game, PowerId } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { POLITICS, newWorld, type PoliticsState } from '@imp/rules/modules/politics';
import { hiddenCells } from './unknown.ts';

/** Сторона клетки в точках рисунка и радиус скругления углов. */
const SIDE = 10;
const ROUND = 2.5;
/** Меньше стольких клеток рисунок не показывает: одна открытая область не должна занять весь экран. */
const LEAST = 16;

export interface Shape {
  readonly id: string;
  readonly path: string;
  /** Середина самого большого куска земли: сюда приходят линии, здесь стоит имя. */
  readonly x: number;
  readonly y: number;
}
export interface RealmMap {
  readonly box: readonly [left: number, top: number, width: number, height: number];
  readonly shapes: readonly Shape[];
  /** Контуры всех областей одной строкой. */
  readonly borders: string;
}

type Point = readonly [x: number, y: number];

/** Контур клеток. Ряды сдвинуты на полклетки, поэтому счёт идёт половинами: клетка занимает две. */
export function outline(cells: readonly Pick<Cell, 'x' | 'y'>[]): string {
  const halves = cells.flatMap(({ x, y }): Point[] => [[2 * x + (y & 1), y], [2 * x + (y & 1) + 1, y]]);
  const own = new Set(halves.map(String));
  const free = (u: number, v: number): boolean => !own.has(`${u},${v}`);
  /** Стороны по часовой стрелке: начало → концы. */
  const next = new Map<string, Point[]>();
  const side = (from: Point, to: Point): void => void next.set(String(from), [...(next.get(String(from)) ?? []), to]);
  for (const [u, v] of halves) {
    if (free(u, v - 1)) side([u, v], [u + 1, v]);
    if (free(u + 1, v)) side([u + 1, v], [u + 1, v + 1]);
    if (free(u, v + 1)) side([u + 1, v + 1], [u, v + 1]);
    if (free(u - 1, v)) side([u, v + 1], [u, v]);
  }
  let path = '';
  for (const [key, ends] of next) {
    while (ends.length) {
      const loop: Point[] = [key.split(',').map(Number) as unknown as Point];
      for (let at = ends.pop(); at; at = next.get(String(at))!.pop()) loop.push(at);
      path += rounded(loop.slice(0, -1).map(([u, v]) => [(u * SIDE) / 2, v * SIDE]));
    }
  }
  return path;
}

/** Замкнутая ломаная со скруглёнными углами. */
function rounded(points: readonly Point[]): string {
  const around = (i: number): Point => points[(i + points.length) % points.length]!;
  const corners = points.filter(([x, y], i) => {
    const [[px, py], [nx, ny]] = [around(i - 1), around(i + 1)];
    return (x - px) * (ny - y) !== (y - py) * (nx - x);
  });
  const toward = ([x, y]: Point, [tx, ty]: Point): string => `${x + Math.sign(tx - x) * ROUND} ${y + Math.sign(ty - y) * ROUND}`;
  return `${corners.map((p, i) => {
    const [from, to] = [corners[(i + corners.length - 1) % corners.length]!, corners[(i + 1) % corners.length]!];
    return `${i ? 'L' : 'M'}${toward(p, from)}Q${p.join(' ')} ${toward(p, to)}`;
  }).join('')}Z`;
}

/** Середина самого большого куска: среднее его клеток, сдвинутое на ближайшую из них. */
function middle(cells: readonly Cell[]): Point {
  const left = new Map(cells.map((cell) => [cell.id, cell]));
  let best: Cell[] = [];
  for (const cell of cells) {
    if (!left.delete(cell.id)) continue;
    const part = [cell];
    for (const { neighbors } of part) for (const id of neighbors) if (left.has(id)) (part.push(left.get(id)!), left.delete(id));
    if (part.length > best.length) best = part;
  }
  const spots = best.map(({ x, y }): Point => [(x + (y & 1) / 2 + 0.5) * SIDE, (y + 0.5) * SIDE]);
  const [mx, my] = [0, 1].map((axis) => spots.reduce((sum, p) => sum + p[axis]!, 0) / spots.length) as [number, number];
  const far = ([x, y]: Point): number => Math.hypot(x - mx, y - my);
  return spots.reduce((a, b) => (far(b) < far(a) ? b : a));
}

const group = <K>(cells: readonly Cell[], by: (cell: Cell) => K): Map<K, Cell[]> => {
  const out = new Map<K, Cell[]>();
  for (const cell of cells) out.set(by(cell), [...(out.get(by(cell)) ?? []), cell]);
  return out;
};

/** Старый или Новый Свет глазами игрока: закрытых клеток и незнакомых племён здесь нет. Земли не видно — `null`. */
export function realmMap(seen: Game, me: PowerId, overseas: boolean): RealmMap | null {
  const { owners } = seen.state.modules[POLITICS] as PoliticsState;
  const [far, hidden] = [newWorld(seen.state.settings), hiddenCells(seen, me)];
  const land = seen.board.cells.filter((c) => c.province && owners[c.province] && far.has(c.province) === overseas && !hidden.has(c.id));
  if (!land.length) return null;
  const [xs, ys] = [land.map((c) => c.x), land.map((c) => c.y)];
  const span = (all: readonly number[], extra: number): [number, number] => {
    const [low, high] = [Math.min(...all) - 0.6, Math.max(...all) + extra + 0.6];
    const more = Math.max(0, LEAST - (high - low)) / 2;
    return [(low - more) * SIDE, (high - low + 2 * more) * SIDE];
  };
  const [[left, width], [top, height]] = [span(xs, 1.5), span(ys, 1)];
  return {
    box: [left, top, width, height],
    shapes: [...group(land, (c) => owners[c.province]!)].map(([id, cells]) => {
      const [x, y] = middle(cells);
      return { id, path: outline(cells), x, y };
    }),
    borders: [...group(land, (c) => c.province).values()].map(outline).join(''),
  };
}
