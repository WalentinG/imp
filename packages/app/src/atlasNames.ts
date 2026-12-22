// Где на карте-атласе стоят имена стран: в самом широком месте своей земли и не друг на друге. DOM нет.
import type { AtlasLand } from './atlasLand.ts';

export interface NameSize { readonly width: number; readonly height: number }
export interface NameSpot { readonly id: string; readonly x: number; readonly y: number }

/** `fits` — можно ли имени стоять здесь: держава подписана дома, а не в колонии. `size` — сколько точек займёт имя вместе со знаком. Земли на листе не видно — имени нет. */
export function nameSpots({ width, height, side, owners, own, near, mist }: AtlasLand, size: (id: string) => NameSize, fits: (id: string, x: number) => boolean = () => true): NameSpot[] {
  const step = Math.max(2, Math.round(side / 3));
  const spots = owners.map((): { x: number; y: number; room: number }[] => []);
  for (let y = step; y < height; y += step) for (let x = step; x < width; x += step) {
    const i = y * width + x;
    if (own[i]! >= 0 && mist[i]! < 200 && fits(owners[own[i]!]!, x)) spots[own[i]!]!.push({ x, y, room: near[i]! });
  }
  const placed: (NameSpot & NameSize)[] = [];
  // Тесным — первый выбор: большой стране есть куда подвинуться.
  for (const k of owners.map((_, i) => i).sort((a, b) => spots[a]!.length - spots[b]!.length)) {
    const own = spots[k]!;
    if (!own.length) continue;
    const id = owners[k]!;
    const { width: w, height: h } = size(id);
    const heart = own.reduce((a, b) => (b.room > a.room ? b : a));
    const cost = (s: { x: number; y: number; room: number }): number => {
      const over = placed.reduce((sum, o) => sum + Math.max(0, (w + o.width) / 2 - Math.abs(s.x - o.x)) * Math.max(0, (h + o.height) / 2 - Math.abs(s.y - o.y)), 0);
      const out = Math.max(0, w / 2 - s.x) + Math.max(0, s.x + w / 2 - width) + Math.max(0, h / 2 - s.y) + Math.max(0, s.y + h / 2 - height);
      return over * 0.2 + out * 4 - Math.min(s.room, 2.4 * side) + Math.hypot(s.x - heart.x, s.y - heart.y) * 0.12;
    };
    const best = own.map((s) => [s, cost(s)] as const).reduce((a, b) => (b[1] < a[1] ? b : a))[0];
    placed.push({ id, x: best.x, y: best.y, width: w, height: h });
  }
  return placed.map(({ id, x, y }) => ({ id, x, y }));
}
