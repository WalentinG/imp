// Общее для слоёв рисунка: размер клетки, кто чем владеет, цвета, мелкие помощники SVG.
import { ownerColors } from './colors.ts';
import { cellLeft, keyOf, type Seg } from './layout.ts';
import type { World } from './world.ts';

export interface Scene {
  readonly world: World;
  /** Сторона клетки в точках рисунка. */
  readonly s: number;
  readonly hidden: ReadonlySet<string>;
  /** Владелец клетки по её области; пусто — ничья или море. */
  readonly ownerOf: (cell: number) => string;
  readonly color: (owner: string) => string;
  readonly owners: readonly string[];
  /** Держава, чьими глазами карта: её земля яркая, чужая приглушена. Пусто — все равны. */
  readonly me: string;
  readonly nameOf: NameOf;
}

/** Имя на карте: страны или города. */
export type NameOf = (kind: 'country' | 'town', id: string) => string;

export function makeScene(world: World, s: number, me = '', nameOf: NameOf = (_, id) => id): Scene {
  const { board, land } = world;
  const named = [...Object.values(board.owners), ...Object.values(board.colonies), ...[...board.units, ...board.armies, ...board.fleets, ...board.lots].map((item) => item.owner)];
  const colors = ownerColors(named);
  return {
    world,
    s,
    hidden: new Set(board.hidden),
    ownerOf: (cell) => board.owners[land.province[cell] ?? 0] ?? '',
    color: (owner) => colors.get(owner) ?? '#666666',
    owners: [...new Set(named)].sort(),
    me,
    nameOf,
  };
}

export const n = (value: number): number => +value.toFixed(2);
export const esc = (text: string): string => text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
export const layer = (id: string, body: string, attrs = ''): string => `<g id="sk-${id}" class="sk-layer"${attrs ? ' ' + attrs : ''}>${body}</g>`;

/** Кусок рисунка в клетке (x, y); внутри координаты 0–40, как при стороне клетки 40. */
export const inCell = (scene: Scene, x: number, y: number, body: string): string =>
  `<g transform="translate(${n(cellLeft(x, y) * scene.s)} ${n(y * scene.s)}) scale(${n(scene.s / 40)})">${body}</g>`;

export const path = (scene: Scene, segs: readonly Seg[], dx = 0, dy = 0): string =>
  segs.map((g) => `M${n(g.x1 * scene.s + dx)} ${n(g.y1 * scene.s + dy)}L${n(g.x2 * scene.s + dx)} ${n(g.y2 * scene.s + dy)}`).join('');

/** Постоянный порядок: по ряду, клетке, владельцу — рисунок не зависит от порядка в списках. */
export const sorted = <T extends { x: number; y: number; owner?: string }>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => a.y - b.y || a.x - b.x || (a.owner ?? '').localeCompare(b.owner ?? ''));

/** Раскладывает записи по клеткам: у каждой — её номер среди записей той же клетки. */
export const stacked = <T extends { x: number; y: number; owner?: string }>(list: readonly T[]): [T, number][] => {
  const seen = new Map<string, number>();
  return sorted(list).map((item) => {
    const index = seen.get(keyOf(item.x, item.y)) ?? 0;
    seen.set(keyOf(item.x, item.y), index + 1);
    return [item, index];
  });
};

export const label = (text: string | number, x: number, y: number, size: number, fill = '#fff', halo = '#000'): string =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" stroke="${halo}" stroke-width="${n(size / 4)}" paint-order="stroke">${esc(String(text))}</text>`;
