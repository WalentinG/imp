// Фигурки: гражданские отряды, полки, корабли, города. Свой силуэт у каждого вида, цвет — державы. Рисунки свои.
import { n } from './scene.ts';

const SKIN = '#f0c9a0';
const INK = '#2a2118';

/** Белый контур вокруг рисунка: те же линии толще и белым — фигурка видна на любой земле. */
const outlined = (body: string): string => `<g stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity="0.95">${body.replace(/ (stroke|stroke-width|fill)="[^"]*"/g, '')}</g>${body}`;

const man = (color: string, hat: string, tool: string): string =>
  outlined(
    `<path d="M4 29V20q0-7 7-7t7 7v9z" fill="${color}" stroke="${INK}" stroke-width="1"/>` +
    `<circle cx="11" cy="8.500" r="4.300" fill="${SKIN}" stroke="${INK}" stroke-width="1"/>` + hat + tool,
  );
const shaft = (d: string, width = 2): string => `<path d="${d}" fill="none" stroke="#6b4423" stroke-width="${width}" stroke-linecap="round"/>`;
const metal = (d: string, fill = '#8d99a6'): string => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;

const CIVILIANS: Readonly<Record<string, (color: string) => string>> = {
  // Строитель: жёлтая каска и молот.
  builder: (c) => man(c, metal('M5.500 8q0-6 5.500-6t5.500 6z', '#f2b705'), shaft('M20 28V14') + metal('M15.500 10h9v5h-9z')),
  // Инженер: синяя треуголка и нивелир на треноге.
  engineer: (c) => man(c, metal('M4 7.500L11 1.500L18 7.500Q11 5 4 7.500z', '#274b8a'), shaft('M20.500 17L16.500 29M20.500 17L24.500 29M20.500 17V29', 1.6) + metal('M16 12.500h9v4h-9z', '#d9a93a')),
  // Старатель: широкая шляпа и кирка.
  explorer: (c) => man(c, metal('M2.500 7.500h17q-3-2.500-5-2.500q0-3.500-3.500-3.500t-3.500 3.500q-2 0-5 2.500z', '#8a5a2b'), shaft('M20.500 28V12') + metal('M14.500 15q6-7 12 0q-6-3.500-12 0z')),
  // Путеец: кепка и рельс.
  railBuilder: (c) => man(c, metal('M6 7.500q0-5 5-5t5 4h3v1.500z', '#444'), metal('M18 10h7v2.500h-2v12h2V27h-7v-2.500h2v-12h-2z', '#59636e')),
  // Купец: шляпа с пером и кошель.
  merchant: (c) => man(c, metal('M3.500 7.500h15l-3-2V2.500h-9v3z', '#5b2a6e') + metal('M15 3q5-3 6 1q-3 2-6 1.500z', '#fff'), metal('M17 18h6l-1.500 2.500q4 3 2.500 6.500q-4 2.500-8 0q-1.500-3.500 2.500-6.500z', '#e0b12f')),
};

/** Гражданский отряд в рамке 26×30. Незнакомый вид — человек без примет. */
export const unitFigure = (kind: string, color: string): string => CIVILIANS[kind]?.(color) ?? man(color, '', '');

/** Полк в рамке 20×30: каска, мундир, пика. */
export const soldier = (color: string): string =>
  outlined(shaft('M17 29V2', 1.6) + metal('M17 0l2 5h-4z', '#dfe5ea') + `<path d="M2 29V20q0-7 7-7t7 7v9z" fill="${color}" stroke="${INK}" stroke-width="1"/><path d="M4 17l10 9M14 17L4 26" fill="none" stroke="#fff" stroke-width="1.500"/><circle cx="9" cy="8.500" r="4.300" fill="${SKIN}" stroke="${INK}" stroke-width="1"/>` + metal('M3 8q0-6.500 6-6.500t6 6.500z'));

/** Корабль в рамке 32×30: корпус цвета державы, два паруса. */
export const shipFigure = (color: string): string =>
  outlined(shaft('M16 22V2M8 22V7', 1.6) + metal('M17 4q8 6 0 15z', '#fff') + metal('M15 5q-4 6 0 13z', '#f3ead6') + metal('M7 8q-6 5 0 11z', '#fff') + `<path d="M1 20h30l-5 8H6z" fill="${color}" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"/>`);

/** Число на цветном кружке. */
export const badge = (value: number | string, x: number, y: number, color: string, r = 5.5): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#fff" stroke-width="1.200"/><text x="${x}" y="${n(y + r * 0.62)}" font-size="${n(r * 1.7)}" font-weight="700" text-anchor="middle" fill="#fff">${value}</text>`;

const house = (x: number, y: number, w: number, roof: string): string =>
  `<path d="M${x} ${y}h${w}v${n(w * 0.75)}h${-w}z" fill="#fbf3e2" stroke="${INK}" stroke-width="0.900"/><path d="M${n(x - 1)} ${y}L${n(x + w / 2)} ${n(y - w * 0.65)}L${n(x + w + 1)} ${y}z" fill="${roof}" stroke="${INK}" stroke-width="0.900" stroke-linejoin="round"/>`;

/** Город в клетке 40×40: дома с крышами цвета страны. */
export const townFigure = (color: string): string => outlined(house(8, 15, 9, color) + house(22, 14, 10, color) + house(14, 20, 11, color));

/** Столица: замок с флагом цвета страны. */
export const capitalFigure = (color: string): string =>
  outlined(
    `<path d="M20 12V1" fill="none" stroke="${INK}" stroke-width="1.400"/><path d="M20 1h10l-3 3l3 3H20z" fill="${color}" stroke="${INK}" stroke-width="0.800"/>` +
    `<path d="M7 29V13h3v2h2v-2h3v4h3v-6h4v6h3v-4h3v2h2v-2h3v16z" fill="#f4ead2" stroke="${INK}" stroke-width="1.100" stroke-linejoin="round"/>` +
    `<path d="M17 29v-5q3-4 6 0v5z" fill="${color}" stroke="${INK}" stroke-width="0.900"/>`,
  );

/** Постройка на клетке: по домику на уровень, до четырёх, в левом верхнем углу. */
export const farmstead = (level: number): string =>
  outlined(([[3, 7], [12, 7], [3, 16], [12, 16]] as const).slice(0, level).map(([x, y]) => house(x, y, 7, '#a8432f')).join(''));
