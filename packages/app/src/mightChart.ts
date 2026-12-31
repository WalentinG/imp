// «Сила» по годам: линии держав пером на бумаге, строкой SVG. Счёт линий — mightHistory.ts, вид — might.css. DOM нет.
import type { Line } from './mightHistory.ts';

type Spot = readonly [x: number, y: number];
export interface Look {
  readonly pc: boolean;
  color(id: string): string;
  name(id: string): string;
}
/** Лист: размер, поля под числа, годы и флаги, размер флага и промежуток между ними. */
const PC = { wide: 912, tall: 530, left: 54, right: 150, top: 16, low: 36, flag: 42, gap: 38, years: 7 };
const PHONE = { wide: 350, tall: 430, left: 42, right: 44, top: 12, low: 28, flag: 30, gap: 26, years: 4 };

const round = (n: number): number => Math.round(n * 10) / 10;
/** Дрожь руки: от −1 до 1, для одного места одна и та же. */
const shake = (n: number): number => (Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1) * 2 - 1;
const path = (spots: readonly Spot[]): string => spots.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`).join('');
/** Прямая от руки: коленца через каждые 60 точек. */
function ruled([ax, ay]: Spot, [bx, by]: Spot): string {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 60));
  return path(Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n + shake(ax + ay + i) * 0.7, ay + ((by - ay) * i) / n + shake(ay - bx + i * 3) * 0.7] as const));
}

/** Круглый шаг, чтобы делений вышло не больше `most`: 1, 2, 5, 10… */
export function stepOf(length: number, most: number): number {
  for (let ten = 1; ; ten *= 10) for (const k of [1, 2, 5]) if (length / (k * ten) <= most) return k * ten;
}
const marksOf = (from: number, to: number, most: number): number[] => {
  const step = stepOf(to - from, most);
  const first = Math.ceil(from / step) * step;
  return Array.from({ length: Math.floor((to - first) / step) + 1 }, (_, i) => first + i * step);
};

/** Раздвинуть флаги: каждый не ближе `gap` к соседу и внутри листа; порядок сохраняется. */
export function spread(wanted: readonly number[], gap: number, low: number, high: number): number[] {
  const out = [...wanted];
  for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i]!, i ? out[i - 1]! + gap : low);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i]!, i < out.length - 1 ? out[i + 1]! - gap : high);
  return out;
}

const flag = (id: string, x: number, y: number, wide: number): string => {
  const high = (wide * 2) / 3;
  const box = `x="${round(x)}" y="${round(y - high / 2)}" width="${wide}" height="${round(high)}"`;
  return `<image ${box} href="art/flags/${id}.svg" preserveAspectRatio="xMidYMid slice"/><rect ${box} class="mt-edge"/>`;
};

/** Рисунок; хоть у кого-то показатель был больше нуля. */
export function chart(lines: readonly Line[], { pc, color, name }: Look): string {
  const { wide, tall, left, right, top, low, flag: size, gap, years } = pc ? PC : PHONE;
  const [end, floor] = [wide - right, tall - low];
  const all = lines.flatMap((l) => l.spots);
  const [from, to] = [Math.min(...all.map(([year]) => year)), Math.max(...all.map(([year]) => year))];
  const most = Math.max(...all.map(([, n]) => n));
  const x = (year: number): number => left + ((year - from) / (to - from || 1)) * (end - left);
  const y = (n: number): number => floor - (n / (most * 1.04)) * (floor - top);

  const grid = marksOf(0, most, 5).filter((n) => n).map((n) => `<path class="mt-faint" d="${ruled([left, y(n)], [end, y(n)])}"/><text x="${left - 8}" y="${round(y(n) + 5)}" text-anchor="end">${n}</text>`).join('');
  // До 1700 года ход — два года: года, которого не было, не пишем.
  const lived = new Set(all.map(([year]) => year));
  const dates = marksOf(from, to, years).filter((year) => lived.has(year)).map((year) => `<path d="M${round(x(year))} ${floor - 1}l${round(shake(year))} 8"/><text x="${round(x(year))}" y="${tall - 7}" text-anchor="middle">${year}</text>`).join('');
  const axes = `<g class="mt-ink"><path d="${ruled([left, top - 6], [left, floor + 1])}"/><path d="${ruled([left - 4, floor], [end + 2, floor])}"/></g>`;

  // Равные линии идут рядом, а не одна под другой.
  const beside = (i: number): number => (i - (lines.length - 1) / 2) * 1.6;
  const drawn = lines.map((line, i) => ({ line, spots: line.spots.map(([year, n]): Spot => [x(year), Math.min(y(n) + beside(i), floor - 1)]) }));
  const strokes = [...drawn].sort((a, b) => Number(a.line.me) - Number(b.line.me)).map(({ line, spots }) => {
    const d = path(spots.length > 1 ? spots : [spots[0]!, [spots[0]![0] + 1, spots[0]![1]]]);
    const [ex, ey] = spots.at(-1)!;
    const gone = line.fallen ? `<path class="mt-gone" d="M${round(ex - 5)} ${round(ey - 5)}l10 10m0 -10l-10 10"/>${flag(line.id, ex - size / 3, ey - size * 0.55, (size * 2) / 3)}` : '';
    return `<g class="mt-line${line.me ? ' me' : ''}" data-hot="${name(line.id)}"><path class="mt-near" d="${d}"/><path class="mt-under" d="${d}"/><path d="${d}" stroke="${color(line.id)}"/>${gone}</g>`;
  }).join('');

  const living = drawn.filter(({ line }) => !line.fallen).map(({ line, spots }) => ({ line, y: spots.at(-1)![1] })).sort((a, b) => a.y - b.y);
  const spots = spread(living.map((l) => l.y), gap, top + size / 3, floor - size / 3);
  const flags = living.map(({ line, y: from }, i) => {
    const at = spots[i]!;
    return `<g class="mt-end${line.me ? ' me' : ''}"><path class="mt-lead" d="M${end + 3} ${round(from)}L${end + 11} ${round(at)}"/>${flag(line.id, end + 13, at, size)}${pc ? `<text x="${end + 20 + size}" y="${round(at + 6)}">${name(line.id)}</text>` : ''}</g>`;
  }).join('');
  return `<svg class="mt-chart" viewBox="0 0 ${wide} ${tall}" role="img" aria-label="Державы по годам, ${from}–${to}">${grid}<g class="mt-ink">${dates}</g>${strokes}${axes}${flags}</svg>`;
}

/** Рисунки переключателя пером: кривая по годам и столбцы. */
export const SIGNS = {
  years: '<svg viewBox="0 0 48 40"><path d="M6 3Q5 20 6 35Q24 34 44 35"/><path class="mt-bold" d="M8 29Q14 27 17 21T27 19Q32 17 41 5"/><path d="M34 6L41.500 4.500L41 12"/></svg>',
  now: '<svg viewBox="0 0 48 40"><path d="M3 36Q24 35 45 36M8 35V9h8V35M20 35V17h8V35M32 35V25h8V35"/><path d="M9 16l6 -4M9 23l6 -4M9 30l6 -4M21 24l6 -4M21 31l6 -4M33 32l6 -4"/></svg>',
} as const;
