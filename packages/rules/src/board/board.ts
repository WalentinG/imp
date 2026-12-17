// Неизменная карта партии: клетки, соседства, области, города, реки.
// Строится один раз из Grid v1 и в состоянии партии не хранится (сохраняется сама сетка).

import { OFF_MAP, WALL_TERRAIN, terrainOf, type Terrain } from '../content/index.ts';
import { assertGrid, provinceNumber, type Grid } from './grid.ts';

/** Номер клетки: y * w + x. */
export type CellId = number;
export type ProvinceId = number;

export interface Cell {
  readonly id: CellId;
  readonly x: number;
  readonly y: number;
  readonly code: string;
  /** null — клетка за краем карты ("?"). */
  readonly terrain: Terrain | null;
  /** 0 — нет области (море). */
  readonly province: ProvinceId;
  readonly river: boolean;
  /** Соседи внутри карты, без клеток "?" (6 по раскладке кирпичом); на замкнутой карте — и через край. */
  readonly neighbors: readonly CellId[];
}

export interface Town {
  readonly cell: CellId;
  readonly name: string;
  readonly capital: boolean;
  readonly province: ProvinceId;
}

export interface Province {
  readonly id: ProvinceId;
  readonly cells: readonly CellId[];
  /** Город области; у области без города — null. */
  readonly town: CellId | null;
}

export interface Board {
  readonly w: number;
  readonly h: number;
  /** Карта замкнута по кругу (`edgeX: "wrap"`): столбцы 0 и w − 1 — соседи. */
  readonly wrap: boolean;
  readonly cells: readonly Cell[];
  readonly provinces: ReadonlyMap<ProvinceId, Province>;
  readonly towns: readonly Town[];
}

/** Соседи по Grid v1: a = x + (y mod 2) − 1. */
export function neighborCoords(x: number, y: number): [number, number][] {
  const a = x + (y & 1) - 1;
  return [
    [x - 1, y],
    [x + 1, y],
    [a, y - 1],
    [a + 1, y - 1],
    [a, y + 1],
    [a + 1, y + 1],
  ];
}

/** Сколько шагов по соседям между клетками на сплошной карте; на замкнутой — по короткой стороне круга. */
export function distance({ w, wrap }: Board, a: Cell, b: Cell): number {
  const q = (c: Cell): number => c.x - (c.y - (c.y & 1)) / 2;
  const dr = a.y - b.y;
  const steps = (dq: number): number => (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  const dq = q(a) - q(b);
  return wrap ? Math.min(steps(dq), steps(dq - w), steps(dq + w)) : steps(dq);
}

export function buildBoard(grid: Grid): Board {
  assertGrid(grid);
  const { w, h } = grid;
  const wrap = grid.edgeX === 'wrap';
  /** Столбец на карте: на замкнутой за краем идёт другой край. */
  const column = (x: number): number => (wrap ? (x + w) % w : x);
  const id = (x: number, y: number): CellId => y * w + x;
  const code = (x: number, y: number): string => grid.cells[y]?.[x] ?? OFF_MAP;
  const onMap = (x: number, y: number): boolean => x >= 0 && x < w && y >= 0 && y < h && code(x, y) !== OFF_MAP;

  const riverCells = new Set<CellId>();
  for (const path of grid.rivers ?? []) for (const [x, y] of path) if (onMap(x, y)) riverCells.add(id(x, y));

  const cells: Cell[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = code(x, y);
      cells.push(
        Object.freeze({
          id: id(x, y),
          x,
          y,
          code: c,
          terrain: c === OFF_MAP ? null : terrainOf(c),
          province: c === OFF_MAP ? 0 : provinceNumber(grid.provinces?.[y]?.[x] ?? '0'),
          river: riverCells.has(id(x, y)),
          neighbors: Object.freeze(
            onMap(x, y) ? neighborCoords(x, y).map(([u, v]) => [column(u), v] as const).filter(([u, v]) => onMap(u, v)).map(([u, v]) => id(u, v)) : [],
          ),
        }),
      );
    }

  const towns: Town[] = (grid.towns ?? []).map((t) => {
    const cell = cells[id(t.x, t.y)];
    if (!cell?.terrain) throw new Error(`Grid v1: город ${t.name} за краем карты`);
    return Object.freeze({ cell: cell.id, name: t.name, capital: t.type === 'capital', province: t.province ?? cell.province });
  });

  const members = new Map<ProvinceId, CellId[]>();
  for (const cell of cells)
    if (cell.province) {
      const list = members.get(cell.province) ?? [];
      list.push(cell.id);
      members.set(cell.province, list);
    }
  const provinces = new Map<ProvinceId, Province>();
  for (const [pid, list] of [...members].sort((a, b) => a[0] - b[0]))
    provinces.set(pid, Object.freeze({ id: pid, cells: Object.freeze(list), town: towns.find((t) => t.province === pid)?.cell ?? null }));

  return Object.freeze({ w, h, wrap, cells: Object.freeze(cells), provinces, towns: Object.freeze(towns) });
}

/** Ь47: по клетке ходят войска — суша без гор. */
export const passable = (cell: Cell): boolean => cell.terrain !== null && !cell.terrain.water && !WALL_TERRAIN.includes(cell.code);

/** Ч2, Ь47: граничат ли области по суше: есть соседние клетки суши без гор по обе стороны. Река границе не мешает. */
export function borders(board: Board, a: ProvinceId, b: ProvinceId): boolean {
  const open = (id: CellId, province: ProvinceId): boolean => board.cells[id]!.province === province && passable(board.cells[id]!);
  return a !== b && (board.provinces.get(a)?.cells ?? []).some((id) => open(id, a) && board.cells[id]!.neighbors.some((n) => open(n, b)));
}

export function cellAt(board: Board, x: number, y: number): Cell | undefined {
  if (x < 0 || x >= board.w || y < 0 || y >= board.h) return undefined;
  return board.cells[y * board.w + x];
}

/** Ключ клетки в контракте с миром: "x,y". */
export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;
