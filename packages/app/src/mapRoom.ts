// Сколько места на карте осталось от карточки и рамки: середина свободного и сдвиг клетки из-под них. Точки канвы, DOM нет.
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

/** Карточка висит сверху справа, рамка лежит снизу: одна сужает место справа, другая — снизу. */
const aside = (box: Box): boolean => box.right - box.left < box.left;
const hangs = (box: Box, height: number): boolean => aside(box) && box.top < height / 2;

/** Середина места, свободного от карточки и рамки. */
export function freeMiddle(width: number, height: number, over: readonly Box[]): Spot {
  const right = Math.min(width, ...over.filter((b) => hangs(b, height)).map((b) => b.left));
  const bottom = Math.min(height, ...over.filter((b) => !hangs(b, height)).map((b) => b.top));
  return { x: right / 2, y: bottom / 2 };
}

/** На сколько сдвинуть клетку стороной `cell` с серединой `at`, чтобы её ничто не закрывало: от карточки влево, от рамки вверх. Не закрыта — нули. */
export function clearOf(at: Spot, cell: number, over: readonly Box[]): Spot {
  const half = cell / 2;
  const [x, y] = [at.x, at.y];
  const hit = over.find((b) => x + half > b.left && x - half < b.right && y + half > b.top && y - half < b.bottom);
  if (!hit) return { x: 0, y: 0 };
  return aside(hit) && hit.top < half * 2 ? { x: hit.left - cell - x, y: 0 } : { x: 0, y: hit.top - cell - y };
}
