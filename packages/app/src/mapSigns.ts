// Знаки приказов предметами эпохи: топор, молот, якорь, штурвал. Одни и те же в меню у клетки, в листах хода и курсором карты (`aimCursor.ts`); на саму карту они не ставятся.
// Строки SVG в квадрате −12…12, свет сверху слева, тонкая тёмная обводка.
import { iconSvg } from './icons.ts';

const INK = '#2a1a0c';
/** Залитая фигура с обводкой. */
const shape = (d: string, fill: string, width = 0.7): string => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
/** Блик или тень без обводки. */
const facet = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Прут или древко: тёмный край, тело, блик. */
const rod = (d: string, color: string, light: string, width: number): string => line(d, INK, width + 1.2) + line(d, color, width) + line(d, light, width * 0.3);
const turn = (angle: number, art: string, move = ''): string => `<g transform="${move}rotate(${angle})">${art}</g>`;
/** Инструмент на рукояти, наискось и целиком в квадрате. */
const held = (head: string): string => turn(32, HANDLE + head, 'translate(0 .9) scale(.93) ');
const WOOD = ['#8a5a2e', '#c08a4e'] as const;
const STEEL = '#8d99a4';
const LIGHT = '#dfe6ea';
const DARK = '#5d6872';
const BRASS = '#d9a441';

const HANDLE = rod('M0 -8V10', ...WOOD, 2.2);
const AXE = held(shape('M2.200 -9L-2 -8.600Q-6 -10.600 -8.800 -10.400Q-10.800 -5.500 -8.800 -.4Q-6 -1.400 -2 -4L2.200 -3.600z', STEEL) + facet('M-8.500 -9.800Q-10.200 -5.500 -8.500 -1L-6.700 -2Q-8 -5.500 -6.700 -9.400z', LIGHT) + facet('M1.700 -4.200L-2 -4.500L-5.500 -2.400L-5.800 -3.200L-2 -5.600L1.700 -5.400z', DARK));
const HAMMER = held(shape('M-7.500 -10.500H3.500L8.500 -8.800V-6.200L3.500 -4.500H-7.500z', STEEL) + facet('M-7 -10H3.400L8 -8.500V-8H-7z', LIGHT) + facet('M-7 -5.900H4.500L3.400 -5H-7z', DARK));
const PICK = held(shape('M-11 -2.800Q-6.500 -10.500 0 -10.600Q6.500 -10.500 11 -2.800Q5.500 -6.700 0 -6.700Q-5.500 -6.700 -11 -2.800z', STEEL) + facet('M-9.500 -4.700Q-5.500 -9.800 0 -9.900Q5 -9.800 8.500 -6Q4.500 -8.600 0 -8.700Q-5.500 -8.700 -9.500 -4.700z', LIGHT));
const SICKLE = rod('M5 5.500L8.800 9.800', ...WOOD, 2.800) + shape('M5.800 5.600Q-2.500 9.500 -8 3.500Q-12 -3 -6.500 -8.500Q-2.500 -11.500 3 -10.800Q-4 -9 -5.200 -3.500Q-5.800 3.800 4.200 3.700z', STEEL) + facet('M-7.300 2.800Q-10.700 -3 -6 -7.800Q-3 -10.300 .4 -10.500Q-5 -8.300 -6.300 -3.700Q-6.800 .4 -5 2.800Q-6 3.600 -7.300 2.800z', LIGHT);
const SPYGLASS = turn(-38, shape('M-11.500 -2H-4V2H-11.500z', BRASS) + shape('M-4.500 -2.700H3V2.700H-4.500z', '#7a4a24') + shape('M2.500 -3.500H11V3.500H2.500z', BRASS) + facet('M-11 -1.500H-5V-.7H-11zM3 -3H10.500V-1.800H3z', '#ffe6a3') + facet('M-4 -2.200H2V-1.200H-4z', '#b47a45') + shape('M10 -4.200H12V4.200H10z', '#b07c22', 0.8));
const PURSE = shape('M-3.500 -4.500Q-10.500 1.500 -8.600 7.200Q-7 10.600 0 10.600T8.600 7.200Q10.500 1.500 3.500 -4.500z', '#9c6433') + facet('M-3.500 -3.500Q-8.800 1.500 -7.600 5.800Q-5.500 .5 -1 -3.500z', '#c98d55') + shape('M-3.800 -4.500Q-6.500 -8.500 -5 -10.300L-1.800 -9L0 -10.800L1.800 -9L5 -10.300Q6.500 -8.500 3.800 -4.500z', '#b0763f') + rod('M-4 -4.400H4', BRASS, '#ffe6a3', 1.2) + `<circle cy="3.800" r="3.900" fill="${BRASS}" stroke="${INK}" stroke-width=".8"/><circle cy="3.800" r="2.300" fill="none" stroke="#8a5f14" stroke-width=".7"/>`;
const ROAD = shape('M-9.500 11Q-8.500 4.500 -2 2.500Q3.500 .8 -.5 -3Q-3.500 -6.500 3.200 -11H5.600Q2.500 -7 5.800 -4Q10.500 1 4.500 4.500Q1 7 2.500 11z', '#d8b479') + line('M-5.500 10.200Q-4.200 6 .4 4.200Q5.800 1.800 2.300 -2.700Q-.2 -5.800 3.800 -9.800', '#a67b43', 1) + line('M-1.300 10.200Q-1 6.900 2.300 5', '#a67b43', 1) + facet('M-8.600 10.300Q-7.300 5.200 -1.800 3.300L-1.300 4.100Q-6 6 -7.200 10.300z', '#f0d7a6');
const RAILS = [-7.500, -2.600, 2.300, 7.200].map((y, i) => shape(`M${-6 - i * 1.3} ${y}h${12 + i * 2.6}v2.200h-${12 + i * 2.6}z`, WOOD[0], 0.8)).join('') + rod('M-3 -10.500L-5.500 10.500M3 -10.500L5.500 10.500', '#79848e', LIGHT, 1.5);
const ANCHOR = rod('M0 -5.500V9M-4.800 -3.600H4.800M-8.300 2.300Q-7.300 8.800 0 9.600Q7.300 8.800 8.300 2.300', '#4d5a66', '#a9b7c2', 2) + shape('M-10.800 4.400L-8.500 -.6L-5.600 3.600zM10.800 4.400L8.500 -.6L5.600 3.600z', '#4d5a66', 0.9) + `<circle cy="-8.200" r="2.200" fill="none" stroke="${INK}" stroke-width="2.800"/><circle cy="-8.200" r="2.200" fill="none" stroke="#8b99a5" stroke-width="1.300"/>`;
const FORT = shape('M-7.800 10.500L-6.600 -4H6.600L7.800 10.500z', '#a99c86') + shape('M-8.600 -3.500V-10.500H-5V-8H-1.800V-10.500H1.800V-8H5V-10.500H8.600V-3.500z', '#c2b59c') + facet('M-7 10L-6 -3H-3.200L-3.800 10z', '#d6cbb4') + line('M-5.600 1.200H-1.500M1.500 1.200H5.800M-1.500 4.800H-5.900M3.500 4.800H6.200', '#7d715d', 0.8) + shape('M-2.200 10.500V6.600Q0 3.600 2.200 6.600V10.500z', '#3b2a1a', 0.8);
const SPOKES = Array.from({ length: 8 }, (_, i) => turn(i * 45, rod('M0 -2V-10.300', ...WOOD, 1.500))).join('');
const WHEEL = SPOKES + `<circle r="6.600" fill="none" stroke="${INK}" stroke-width="3.800"/><circle r="6.600" fill="none" stroke="${WOOD[0]}" stroke-width="2.400"/><circle r="7" fill="none" stroke="${WOOD[1]}" stroke-width=".7"/><circle r="2.500" fill="${BRASS}" stroke="${INK}" stroke-width=".9"/><circle cx="-.5" cy="-.6" r=".9" fill="#ffe6a3"/>`;
/** Сабля остриём вверх влево; две накрест — атака. */
const SABRE = shape('M-10.500 -10Q-3 -7.500 5 3.600L3.300 5.200Q-5 -2.500 -10.500 -10z', LIGHT, 0.7) + line('M-8.500 -8.300Q-3 -4.500 3.600 4.200', STEEL, 0.8) + rod('M1.200 6.700Q4.800 6.500 6.600 1.500', BRASS, '#ffe6a3', 1.300) + rod('M5 5.200L8.600 9', '#7d2018', '#b8473a', 2.2);
const ATTACK = SABRE + `<g transform="scale(-1 1)">${SABRE}</g>`;
const BANNER = rod('M-6 10.500V-10.500', ...WOOD, 1.8) + shape('M-5 -10Q0 -12 4 -9.700T10.500 -9.500L7.500 -5.200L10.500 -1Q7 .3 3.500 -1.200T-5 -1.500z', '#2a55a8') + facet('M-4.500 -9.500Q0 -11.300 4 -9L3.700 -7.500Q0 -9.500 -4.500 -7.800z', '#6c93d8');
const BOOT = shape('M-4.500 -10.500H4L3.300 .5Q9.500 2.500 10 6.500V9.500H2L.5 8H-1V9.500H-5.500Q-5.800 4 -4.300 -1z', '#7a4a26') + facet('M-3.800 -9.800H-1.500L-2.200 0Q-3.500 4 -3.300 7.500H-4.800Q-4.800 3 -3.500 -1z', '#b0784a') + shape('M-5 -10.800H4.500V-7.500H-5z', '#a56c3c', 0.9);

/** Знаки по именам приказов. */
export const SIGNS: Readonly<Record<string, string>> = {
  improve: HAMMER,
  town: HAMMER,
  axe: AXE,
  sickle: SICKLE,
  prospect: PICK,
  spyglass: SPYGLASS,
  road: ROAD,
  rail: RAILS,
  port: ANCHOR,
  fort: FORT,
  buy: PURSE,
  attack: ATTACK,
  sail: WHEEL,
  anchor: ANCHOR,
  mission: ANCHOR,
  // Корабль за красным крестом: порт заперт.
  blockade: rod('M0 4V-9.500', ...WOOD, 1.4) + shape('M1.200 -9.500Q9 -4.500 1.200 1.500z', '#f4ead2') + shape('M-1.200 -7.500Q-6.500 -3 -1.200 1.500z', '#e3d4b2') + shape('M-10 3.500H10L6.500 9.500H-7z', WOOD[0]) + line('M-9 -9L9 9M9 -9L-9 9', '#fffaf0', 3.4) + line('M-9 -9L9 9M9 -9L-9 9', '#b32418', 2),
  // Фигура и крест: отряд распущен.
  disband: shape('M-10.500 10Q-10.500 0 -3 0T4.500 10z', '#7a4a26') + shape('M-3 -9.500a4 4.300 0 1 1 -.1 0z', '#e2b98c') + line('M4 2L10 9M10 2L4 9', '#fffaf0', 3.4) + line('M4 2L10 9M10 2L4 9', '#b32418', 2.2),
  // Флаг на берегу над волной: войска сходят на сушу.
  landing: shape('M-10.500 5Q-5 -.5 1 2T10.500 5.500V8H-10.500z', '#d8b67a') + line('M-10 9.200q2.500 -2 5 0t5 0t5 0t5 0', '#1e4d8f', 1.8) + rod('M-2 3.500V-10', ...WOOD, 1.5) + shape('M-1.200 -10.300H8.500L5.800 -6.900L8.500 -3.500H-1.200z', '#b3261c', 0.9),
  march: BANNER,
  move: BOOT,
  // Сон: две буквы «z», большая и малая.
  sleep: line('M-7 -1h6l-6 7h6', '#123a63', 2) + line('M1 -7h5l-5 5.500h5', '#123a63', 1.6),
  // Свой замок: корабли домой, в порт столицы.
  home: shape('M-10 10V-2H-6.500V0H-3.500V-6H3.500V0H6.500V-2H10V10z', '#d9ccb0') + shape('M-4.800 -5.500L0 -9.500L4.800 -5.500z', '#2a55a8', 0.9) + shape('M-2 10V6Q0 3.200 2 6V10z', '#3b2a1a', 0.8) + facet('M-9.300 9.500V-1.300H-7.500V9.500zM-3 -.5V-5H-1.700V2z', '#f4ecd9'),
};

/** Красная черта поверх знака: работа есть, но товара на неё нет. */
const SLASH = line('M-8 8L8 -8', '#fffaf0', 4.400) + line('M-8 8L8 -8', '#c0392b', 2.400);

/** Рисунок приказа или иконка листа (товар, «Дозор»); `no:` — тот же знак, перечёркнутый. */
export const inside = (sign: string): string =>
  sign.startsWith('no:') ? `<g opacity=".6">${inside(sign.slice(3))}</g>${SLASH}` : SIGNS[sign] ?? iconSvg(sign, 19) ?? '';

/** Знак отдельной картинкой — для меню у клетки. */
export const signIcon = (sign: string): string => `<svg viewBox="-12 -12 24 24">${inside(sign)}</svg>`;
