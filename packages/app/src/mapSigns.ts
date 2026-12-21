// Значки приказов: одна картинка на приказ — на клетке, в меню у клетки и у курсора. Строки SVG в квадрате −12…12.
import { iconSvg } from './icons.ts';

const stroke = (d: string, color: string, width: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const HAMMER = stroke('M-4 7L3 -2', '#6b4423', 2.4) + '<path d="M-2 -6l5 -3l6 6l-4 4z" fill="#59636e"/>';
const ANCHOR = stroke('M0 -5V7M-6 2q0 5 6 5t6 -5M-3 -2h6', '#123a63', 2.2) + '<circle cx="0" cy="-7" r="2" fill="#123a63"/>';
/** Клинок с гардой и рукоятью, остриём вверх влево; два накрест — атака. */
const BLADE = '<path d="M-8 -8L-5.600 -4.200L3.200 4.600L4.600 3.200L-4.200 -5.600z" fill="#d9dee3" stroke="#3b4148" stroke-width="1" stroke-linejoin="round"/>' +
  stroke('M1 6.800L6.800 1', '#8a1414', 2.2) + stroke('M4.600 4.600L7.400 7.400', '#5a3515', 2.4) + '<circle cx="8.300" cy="8.300" r="1.500" fill="#8a1414"/>';

/** Значки, которые стоят и на клетке, и на приказе черновика. */
export const SIGNS: Readonly<Record<string, string>> = {
  improve: HAMMER,
  town: HAMMER,
  prospect: stroke('M-5 7L4 -4', '#6b4423', 2.4) + stroke('M-3 -6Q5 -8 7 3', '#59636e', 2.8),
  road: '<path d="M-3 -8h6l4 16h-14z" fill="#8a5a2b"/>' + stroke('M0 -5v2M0 1v3', '#fff', 1.6),
  rail: stroke('M-4 -8V8M4 -8V8', '#444', 2) + stroke('M-6 -5h12M-6 0h12M-6 5h12', '#8a5a2b', 1.8),
  port: ANCHOR,
  fort: '<path d="M-7 7V-6h3v3h2v-3h4v3h2v-3h3V7z" fill="#59636e"/>',
  buy: '<circle r="7" fill="#e0b12f" stroke="#7a5a00" stroke-width="1.500"/>' + stroke('M0 -4v8M-2.500 -2h4M-2 2h4', '#7a5a00', 1.4),
  attack: BLADE + `<g transform="scale(-1 1)">${BLADE}</g>`,
  sail: stroke('M0 4V-8', '#6b4423', 1.6) + '<path d="M1 -8q7 5 0 11z" fill="#fff" stroke="#123a63"/><path d="M-8 4h16l-3 4h-10z" fill="#123a63"/>',
  anchor: ANCHOR,
  mission: ANCHOR,
  // Флаг на берегу над волной: войска сходят на сушу.
  landing: '<path d="M-9 4q4 -5 9 -3t9 0v4h-18z" fill="#c9a86a"/>' + stroke('M-9 7q2.250 -2 4.500 0t4.500 0t4.500 0t4.500 0', '#1e4d8f', 1.8) + stroke('M-1 3V-9', '#6b4423', 1.6) + '<path d="M-1 -9h8l-2.500 3l2.500 3h-8z" fill="#b01818"/>',
  // Флаг с косицами: поход в свою область.
  march: stroke('M-5 9V-9', '#6b4423', 2) + '<path d="M-5 -9h12l-3.500 4l3.500 4h-12z" fill="#1e4d8f"/>',
  // Отпечатки двух сапог: шаг на другую клетку.
  move: '<g fill="#6b4423"><ellipse cx="-3.500" cy="-1" rx="2.600" ry="4.200" transform="rotate(-14 -3.500 -1)"/><ellipse cx="-2.300" cy="5.800" rx="1.900" ry="2" /><ellipse cx="3.800" cy="-5.500" rx="2.600" ry="4.200" transform="rotate(14 3.800 -5.500)"/><ellipse cx="5.400" cy="1.400" rx="1.900" ry="2"/></g>',
  // Свой замок: корабли домой, в порт столицы.
  home: '<path d="M-8 8V-3h3v3h3v-3h4v3h3v-3h3V8z" fill="#fbf3dc" stroke="#3a2208" stroke-width="1.600" stroke-linejoin="round"/>' + stroke('M-2 8V4q2 -3 4 0v4M0 -3V-10l5 2l-5 2', '#3a2208', 1.6),
};

/** Что на значке: рисунок приказа или иконка листа (товар, «Дозор»). */
export const inside = (sign: string): string => SIGNS[sign] ?? iconSvg(sign, 19) ?? '';

/** Значок карты отдельной картинкой — для меню у клетки. */
export const signIcon = (sign: string): string => `<svg viewBox="-12 -12 24 24">${inside(sign)}</svg>`;

/** Значок у курсора: что сделает нажатие здесь. Несколько значков — будет выбор у клетки. */
export function aimIcon(signs: readonly string[]): string {
  const known = signs.filter((s) => inside(s));
  if (!known.length) return '';
  const step = 21;
  const discs = known.map((sign, i) => `<g transform="translate(${i * step} 0)"><circle r="12.500" fill="#8fdcff" opacity=".55"/><circle r="11.200" fill="#fffaf0" stroke="#1c1710" stroke-width="1.300"/><g transform="scale(.88)">${inside(sign)}</g></g>`);
  return `<svg viewBox="-13 -13 ${26 + (known.length - 1) * step} 26" width="${(26 + (known.length - 1) * step) * 1.25}" height="32.500">${discs.reverse().join('')}</svg>`;
}
