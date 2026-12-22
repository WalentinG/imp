// Что лежит на листе карты-атласа: клетки Старого и Нового Света глазами игрока, рядом, в одном масштабе. Закрытых клеток и незнакомых племён здесь нет. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { POLITICS, newWorld, type PoliticsState } from '@imp/rules/modules/politics';
import { hiddenCells } from './unknown.ts';

/** Какая земля на листе: один Свет или оба. */
export type World = 'old' | 'new' | 'both';

/** Поля вокруг земли и море между Светами, в клетках. */
const [EDGE, OCEAN] = [1.4, 4];
/** Меньше стольких клеток лист не показывает: одна открытая область не должна занять весь экран. */
const LEAST = 16;

export interface Sheet {
  /** Сколько клеток в сетке листа: `cols` × `rows`; ряд с нечётным номером сдвинут на полклетки. */
  readonly cols: number;
  readonly rows: number;
  /** Номер области в `provinces` или −1 (море и всё закрытое). */
  readonly land: Int16Array;
  /** 1 — клетка закрыта: берег там не рисуют, земля тает в бумаге. */
  readonly fog: Uint8Array;
  readonly provinces: readonly { readonly id: number; readonly owner: string; readonly far: boolean }[];
  /** Левый верхний угол сетки на листе и сторона клетки, в точках листа. */
  readonly left: number;
  readonly top: number;
  readonly side: number;
  /** Где на листе Старый Свет, по ширине; его нет — `null`. */
  readonly home: readonly [from: number, to: number] | null;
  /** Место середины клетки доски на листе; клетки на листе нет — `null`. */
  at(x: number, y: number): { x: number; y: number } | null;
}

interface Part { readonly far: boolean; readonly x0: number; readonly y0: number; readonly wide: number; readonly high: number }

/** Лист `width` × `height` точек; показать нечего — `null`. */
export function sheetOf(seen: Game, me: PowerId, world: World, width: number, height: number): Sheet | null {
  const { owners } = seen.state.modules[POLITICS] as PoliticsState;
  const [overseas, hidden] = [newWorld(seen.state.settings), hiddenCells(seen, me)];
  const cells = seen.board.cells.filter((c) => c.province && owners[c.province] && !hidden.has(c.id) && (world === 'both' || overseas.has(c.province) === (world === 'new')));
  if (!cells.length) return null;

  // Светов на листе столько, сколько видно; первым стоит тот, что западнее.
  const parts = [false, true].flatMap((far): Part[] => {
    const own = cells.filter((c) => overseas.has(c.province!) === far);
    if (!own.length) return [];
    const [x0, y0] = [Math.min(...own.map((c) => c.x)), Math.min(...own.map((c) => c.y))];
    return [{ far, x0, y0, wide: Math.max(...own.map((c) => c.x)) - x0 + 1, high: Math.max(...own.map((c) => c.y)) - y0 + 1 }];
  }).sort((a, b) => a.x0 - b.x0);
  const ocean = parts.length > 1 ? OCEAN : 0;
  // Вокруг земли — клетка запаса: туда заходит дымка закрытых клеток.
  const [cols, high] = [parts.reduce((sum, p) => sum + p.wide, ocean) + 2, Math.max(...parts.map((p) => p.high))];
  const rows = high + 4;
  const side = Math.min(width / Math.max(LEAST, cols - 1.5 + 2 * EDGE), height / Math.max(LEAST * 0.7, high + 2 * EDGE));

  const provinces: { id: number; owner: string; far: boolean }[] = [];
  const index = new Map<number, number>();
  const land = new Int16Array(cols * rows).fill(-1);
  const fog = new Uint8Array(cols * rows);
  const spots = new Map<string, readonly [col: number, row: number]>();
  const shown = new Set(cells.map((c) => c.id));
  const [left, top] = [(width - (cols + 0.5) * side) / 2, (height - (high + 3) * side) / 2];
  let home: readonly [number, number] | null = null;
  let from = 1;
  for (const { far, x0, y0, wide, high: tall } of parts) {
    // Сдвиг по высоте чётный: иначе сдвинутые ряды поменяются местами.
    const down = 2 * Math.floor((high - tall) / 4) + (y0 & 1 ? 1 : 2);
    for (const c of seen.board.cells) {
      const [col, row] = [c.x - x0 + from, c.y - y0 + down];
      if (c.x < x0 - 1 || c.x > x0 + wide || row < 0 || row >= rows || col < 0 || col >= cols) continue;
      if (hidden.has(c.id)) fog[row * cols + col] = 1;
      if (!shown.has(c.id) || overseas.has(c.province!) !== far) continue;
      if (!index.has(c.province!)) index.set(c.province!, provinces.push({ id: c.province!, owner: owners[c.province!]!, far }) - 1);
      land[row * cols + col] = index.get(c.province!)!;
      spots.set(`${c.x},${c.y}`, [col, row]);
    }
    if (!far) home = [left + from * side, left + (from + wide + 0.5) * side];
    from += wide + ocean;
  }
  return {
    cols, rows, land, fog, provinces, left, top, side, home,
    at(x, y) {
      const spot = spots.get(`${x},${y}`);
      return spot ? { x: left + (spot[0] + (spot[1] & 1) / 2 + 0.5) * side, y: top + (spot[1] + 0.5) * side } : null;
    },
  };
}
