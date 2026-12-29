// Сколько места на карте осталось от строки сверху и рамки снизу: середина свободного и сдвиг клетки из-под них. Точки канвы, DOM нет.
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
interface Spot {
  readonly x: number;
  readonly y: number;
}

const above = (box: Box, height: number): boolean => box.bottom < height / 2;

/** Середина места, свободного от строки и рамки. */
export function freeMiddle(width: number, height: number, over: readonly Box[]): Spot {
  const top = Math.max(0, ...over.filter((b) => above(b, height)).map((b) => b.bottom));
  const bottom = Math.min(height, ...over.filter((b) => !above(b, height)).map((b) => b.top));
  return { x: width / 2, y: (top + bottom) / 2 };
}

/** На сколько сдвинуть клетку стороной `cell` с серединой `at`, чтобы её ничто не закрывало: из-под строки вниз, из-под рамки вверх. Не закрыта — нули. */
export function clearOf(at: Spot, cell: number, height: number, over: readonly Box[]): Spot {
  const half = cell / 2;
  const { x, y } = at;
  const hit = over.find((b) => x + half > b.left && x - half < b.right && y + half > b.top && y - half < b.bottom);
  if (!hit) return { x: 0, y: 0 };
  return { x: 0, y: above(hit, height) ? hit.bottom + cell - y : hit.top - cell - y };
}

/** На сколько сдвинуть клетку с серединой в `c`, чтобы она вошла в окно длиной `long` целиком, с узкой щелью у края. */
export function into(c: number, cell: number, long: number): number {
  const half = cell / 2 + 4;
  return c < half ? half - c : c > long - half ? long - half - c : 0;
}
