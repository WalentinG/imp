// Что рисуется поверх карты: выбранная клетка, где есть работа, значки приказов черновика. Самих отрядов с приказом двигает карта (`draftBoard`). Строки SVG в координатах клетки 40×40.
import type { Chosen, Portrait } from './atlas.ts';
import type { Mark } from './draftMarks.ts';

const stroke = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const HAMMER = stroke('M-4 7L3 -2', '#6b4423', 2.4) + '<path d="M-2 -6l5 -3l6 6l-4 4z" fill="#59636e"/>';
const SIGNS: Readonly<Record<string, string>> = {
  improve: HAMMER,
  town: HAMMER,
  prospect: stroke('M-5 7L4 -4', '#6b4423', 2.4) + stroke('M-3 -6Q5 -8 7 3', '#59636e', 2.8),
  road: '<path d="M-3 -8h6l4 16h-14z" fill="#8a5a2b"/>' + stroke('M0 -5v2M0 1v3', '#fff', 1.6),
  rail: stroke('M-4 -8V8M4 -8V8', '#444', 2) + stroke('M-6 -5h12M-6 0h12M-6 5h12', '#8a5a2b', 1.8),
  port: stroke('M0 -5V7M-6 2q0 5 6 5t6 -5M-3 -2h6', '#123a63', 2.2) + '<circle cx="0" cy="-7" r="2" fill="#123a63"/>',
  fort: '<path d="M-7 7V-6h3v3h2v-3h4v3h2v-3h3V7z" fill="#59636e"/>',
  buy: '<circle r="7" fill="#e0b12f" stroke="#7a5a00" stroke-width="1.500"/>' + stroke('M0 -4v8M-2.500 -2h4M-2 2h4', '#7a5a00', 1.4),
  attack: stroke('M-6 6L6 -6M-6 -6L6 6', '#b01818', 2.8),
  sail: stroke('M0 4V-8', '#6b4423', 1.6) + '<path d="M1 -8q7 5 0 11z" fill="#fff" stroke="#123a63"/><path d="M-8 4h16l-3 4h-10z" fill="#123a63"/>',
  mission: stroke('M0 -5V7M-6 2q0 5 6 5t6 -5M-3 -2h6', '#123a63', 2.2),
};

/** Переход значка не имеет: отряд и так виден на новом месте. */
const signAt = (sign: string, x: number, y: number, size = 1): string =>
  !SIGNS[sign] ? '' : `<g transform="translate(${x} ${y}) scale(${size})"><circle r="11.500" fill="#fff" stroke="#2a2118" stroke-width="1.200"/>${SIGNS[sign]}</g>`;

export interface Marks {
  /** Клетка в рамке. */
  readonly picked: string | null;
  /** Выбранный отряд или флот: вместо рамки — крупная фигура с сиянием. */
  readonly chosen: Chosen | null;
  /** Клетки, куда можно нажать; `sign` — что там произойдёт. */
  readonly hints: readonly { readonly x: number; readonly y: number; readonly sign?: string }[];
  readonly orders: readonly Mark[];
}

/** Тень на закрытых клетках: контур по рядам, `s` — сторона клетки. */
export function veilPath(hidden: readonly string[], s: number): string {
  const closed = new Set(hidden);
  return hidden
    .map((key) => key.split(',').map(Number) as [number, number])
    .filter(([x, y]) => !closed.has(`${x - 1},${y}`))
    .map(([x, y]) => {
      let end = x + 1;
      while (closed.has(`${end},${y}`)) end++;
      return `M${(x + (y & 1) / 2) * s} ${y * s}h${(end - x) * s}v${s}h${(x - end) * s}z`;
    })
    .join('');
}

/** `s` — сторона клетки на рисунке, `portrait` — картинка выбранного от карты. */
export function drawMarks({ picked, chosen: who, hints, orders }: Marks, s: number, portrait: Portrait | null = null): string {
  const left = (x: number, y: number): number => (x + (y & 1) / 2) * s;
  const k = s / 40;
  const square = (x: number, y: number, more: string): string => `<rect x="${left(x, y) + 1.5}" y="${y * s + 1.5}" width="${s - 3}" height="${s - 3}" rx="4" ${more}/>`;
  const center = ({ x, y }: { x: number; y: number }): [number, number] => [left(x, y) + s / 2, (y + 0.5) * s];
  const stacked = new Map<string, number>();
  const lines = orders.map(({ to, sign, goal }) => {
    const b = center(to);
    const d = goal ? `M${b.join(' ')}L${center(goal).join(' ')}` : '';
    // Значки одной клетки — столбиком, иначе виден только последний.
    const above = stacked.get(`${b}`) ?? 0;
    if (SIGNS[sign]) stacked.set(`${b}`, above + 1);
    const path = !goal ? '' : `<path d="${d}" fill="none" stroke="#fff" stroke-width="${6 * k}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${sign === 'attack' ? '#b01818' : '#1e4d8f'}" stroke-width="${3 * k}" stroke-dasharray="${7 * k} ${5 * k}" stroke-linecap="round"/>`;
    return path + signAt(sign, b[0] + 9 * k, b[1] - (9 - 17 * above) * k, 0.8 * k);
  });
  const spots = hints.map(({ x, y, sign }) => square(x, y, 'fill="#ffe14d" fill-opacity="0.32" stroke="#e0a800" stroke-width="2"') + (sign ? signAt(sign, left(x, y) + s - 11 * k, (y + 1) * s - 11 * k, 0.72 * k) : ''));
  const [x, y] = (picked ?? '').split(',').map(Number);
  // Картинка есть — рамка на клетке отряда лишняя; на другой клетке она нужна.
  const framed = picked !== null && !(portrait && who && picked === `${who.x},${who.y}`);
  const figure = portrait ? `<image class="app-chosen" href="${portrait.image}" x="${portrait.x * s}" y="${portrait.y * s}" width="${portrait.width * s}" height="${portrait.height * s}"/>` : '';
  const chosen = !framed ? '' : square(x!, y!, `class="app-picked" fill="none" stroke="#fff" stroke-width="${4 * k}"`);
  return spots.join('') + figure + lines.join('') + chosen;
}
