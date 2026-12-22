// Знаки приказов предметами эпохи: топор, молот, якорь, штурвал. Одни и те же в меню у клетки, в листах хода и курсором карты (`aimCursor.ts`); на саму карту они не ставятся.
import { iconSvg } from './icons.ts';
import { cursorArt } from './cursorArt.ts';

const picture = (name: keyof typeof cursorArt): string =>
  `<image href="data:image/webp;base64,${cursorArt[name]}" x="-12" y="-12" width="24" height="24"/>`;

const INK = '#2a1a0c';
/** Залитая фигура с обводкой. */
const shape = (d: string, fill: string, width = 0.7): string => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const line = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Прут или древко: тёмный край, тело, блик. */
const rod = (d: string, color: string, light: string, width: number): string => line(d, INK, width + 1.2) + line(d, color, width) + line(d, light, width * 0.3);
const WOOD = ['#8a5a2e', '#c08a4e'] as const;

/** Знаки по именам приказов. */
export const SIGNS: Readonly<Record<string, string>> = {
  improve: picture('hammer'),
  town: picture('hammer'),
  axe: picture('axe'),
  sickle: picture('sickle'),
  prospect: picture('pick'),
  spyglass: picture('spyglass'),
  road: picture('road'),
  rail: picture('rails'),
  port: picture('anchor'),
  fort: picture('fort'),
  buy: picture('purse'),
  attack: picture('sabres'),
  sail: picture('wheel'),
  anchor: picture('anchor'),
  mission: picture('anchor'),
  // Корабль за красным крестом: порт заперт.
  blockade: rod('M0 4V-9.500', ...WOOD, 1.4) + shape('M1.200 -9.500Q9 -4.500 1.200 1.500z', '#f4ead2') + shape('M-1.200 -7.500Q-6.500 -3 -1.200 1.500z', '#e3d4b2') + shape('M-10 3.500H10L6.500 9.500H-7z', WOOD[0]) + line('M-9 -9L9 9M9 -9L-9 9', '#fffaf0', 3.4) + line('M-9 -9L9 9M9 -9L-9 9', '#b32418', 2),
  // Фигура и крест: отряд распущен.
  disband: shape('M-10.500 10Q-10.500 0 -3 0T4.500 10z', '#7a4a26') + shape('M-3 -9.500a4 4.300 0 1 1 -.1 0z', '#e2b98c') + line('M4 2L10 9M10 2L4 9', '#fffaf0', 3.4) + line('M4 2L10 9M10 2L4 9', '#b32418', 2.2),
  // Флаг на берегу над волной: войска сходят на сушу.
  landing: picture('landing'),
  march: picture('banner'),
  move: picture('boot'),
  // Сон: две буквы «z», большая и малая.
  sleep: line('M-7 -1h6l-6 7h6', '#123a63', 2) + line('M1 -7h5l-5 5.500h5', '#123a63', 1.6),
  // Свой замок: корабли домой, в порт столицы.
  home: picture('castle'),
};

/** Красная черта поверх знака: работа есть, но товара на неё нет. */
const SLASH = line('M-8 8L8 -8', '#fffaf0', 4.400) + line('M-8 8L8 -8', '#c0392b', 2.400);

/** Рисунок приказа или иконка листа (товар, «Дозор»); `no:` — тот же знак, перечёркнутый. */
export const inside = (sign: string): string =>
  sign.startsWith('no:') ? `<g opacity=".6">${inside(sign.slice(3))}</g>${SLASH}` : SIGNS[sign] ?? iconSvg(sign, 19) ?? '';

/** Знак отдельной картинкой — для меню у клетки. */
export const signIcon = (sign: string): string => `<svg viewBox="-12 -12 24 24">${inside(sign)}</svg>`;
