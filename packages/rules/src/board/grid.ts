// Grid v1 — то, что движок берёт из сетки (docs/grid-v1.md). Остальные поля сетки
// (реки по квадратам, сдвиги картинки, cellSize) движку не нужны и не проверяются здесь.

export interface GridTown {
  readonly x: number;
  readonly y: number;
  readonly type: 'capital' | 'town';
  readonly name: string;
  readonly province?: number;
}

export interface Grid {
  readonly version: 1;
  readonly layout: 'staggered';
  readonly w: number;
  readonly h: number;
  readonly seed: number;
  readonly cells: readonly string[];
  readonly provinces?: readonly string[];
  readonly towns?: readonly GridTown[];
  readonly rivers?: readonly (readonly (readonly [number, number])[])[];
  readonly levels?: Readonly<Record<string, number>>;
  /** Карта замкнута по кругу: столбцы 0 и w − 1 — соседи. Без поля у карты есть левый и правый край. */
  readonly edgeX?: 'wrap';
  readonly roads?: readonly (readonly [number, number, number, number])[];
  readonly [field: string]: unknown;
}

const SIGNS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ';

/** Ь36: номер области — один знак строки `provinces`: 1–9, a–z (10–35), A–Z (36–61), À–ÿ без × и ÷ (62–123); 0 — нет области. */
export const provinceNumber = (sign: string): number => SIGNS.indexOf(sign);
export const provinceSign = (number: number): string => SIGNS[number]!;

const CODES = /^[~.gphrsFbMwutcnid?]+$/;

/** Проверяет то, на что опирается движок. Ошибка — исключение с понятным текстом. */
export function assertGrid(g: Grid): void {
  const fail = (what: string): never => {
    throw new Error(`Grid v1: ${what}`);
  };
  if (g.version !== 1 || g.layout !== 'staggered') fail('version 1 и layout "staggered"');
  if (!Number.isInteger(g.w) || !Number.isInteger(g.h) || g.w <= 0 || g.h <= 0) fail('w и h');
  // У карты уже трёх столбцов клетка стала бы соседом себе самой или дважды одной и той же.
  if (g.edgeX !== undefined && (g.edgeX !== 'wrap' || g.w < 3)) fail('edgeX — только "wrap", и карта не уже трёх столбцов');
  const rows = (a: unknown): boolean =>
    Array.isArray(a) && a.length === g.h && a.every((s) => typeof s === 'string' && s.length === g.w);
  if (!rows(g.cells) || !g.cells.every((s) => CODES.test(s))) fail('cells');
  if (g.provinces !== undefined && (!rows(g.provinces) || !g.provinces.every((s) => [...s].every((sign) => SIGNS.includes(sign)))))
    fail('provinces');
  for (const town of g.towns ?? []) {
    const inside = Number.isInteger(town.x) && Number.isInteger(town.y) && town.x >= 0 && town.x < g.w && town.y >= 0 && town.y < g.h;
    if (!inside || (town.type !== 'capital' && town.type !== 'town')) fail(`город ${town.name}`);
  }
}
