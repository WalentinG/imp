// Перо летописи: земля, стена, деревья, горы и стрелки зарисовки штрихами, строкой SVG. Линия чуть дрожит, как от руки, но всегда одинаково. DOM нет.
import type { Mark, Scene } from './loreScenes.ts';

export const [WIDE, TALL] = [400, 170];
/** Сколько стены занимает дыра вместе с уцелевшим столбом слева. */
export const HOLE = 84;
type Spot = readonly [x: number, y: number];

const round = (n: number): number => Math.round(n * 10) / 10;
/** Дрожь руки: от −1 до 1, для одного места одна и та же. */
const shake = (n: number): number => (Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1) * 2 - 1;
const path = (d: string, look = ''): string => `<path d="${d}"${look && ` class="${look}"`}/>`;
/** Ломаная от руки. */
const pen = (spots: readonly Spot[], look = ''): string => path(spots.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x + shake(x + y))} ${round(y + shake(x - y))}`).join(''), look);

/** Тень под ногами: косые штрихи. */
export const shade = (x: number, y: number, wide: number): string =>
  path(Array.from({ length: Math.round(wide / 7) }, (_, i) => { const at = x - wide / 2 + i * 7 + shake(x + i) * 2; return `M${round(at)} ${round(y + 3 + shake(i + y) * 1.5)}l9 -3.5`; }).join(''), 'lo-thin');

const ground = (y = 160): string => pen(Array.from({ length: 11 }, (_, i) => [i * 40, y + shake(i * 7) * 2] as const), 'lo-thin');

const tree = (x: number, y: number, k: number): string =>
  path(`M${x} ${y}v${-16 * k}M${x + 3 * k} ${y}v${-14 * k}`) +
  path(`M${x - 13 * k} ${y - 16 * k}q${-9 * k} ${-9 * k} ${2 * k} ${-16 * k}q${-3 * k} ${-14 * k} ${11 * k} ${-14 * k}q${15 * k} ${-3 * k} ${15 * k} ${13 * k}q${12 * k} ${6 * k} ${2 * k} ${16 * k}q${-8 * k} ${7 * k} ${-15 * k} ${2 * k}q${-8 * k} ${5 * k} ${-15 * k} ${-1 * k}z`, 'lo-leaf') +
  path([0, 1, 2, 3].map((i) => `M${round(x + (4 + i * 2.4) * k)} ${round(y - (20 + i * 5) * k)}l${7 * k} ${-5 * k}`).join(''), 'lo-thin');

const peak = (x: number, y: number, wide: number, high: number): string =>
  pen([[x - wide / 2, y], [x - wide / 5, y - high * 0.62], [x - wide / 9, y - high * 0.58], [x, y - high], [x + wide / 7, y - high * 0.7], [x + wide / 4, y - high * 0.6], [x + wide / 2, y]], 'lo-leaf') +
  path(Array.from({ length: 6 }, (_, i) => `M${round(x + 3 + i * wide * 0.07)} ${round(y - high * (0.88 - i * 0.13))}l${round(wide * 0.05)} ${round(high * 0.2)}`).join(''), 'lo-thin');

/** Склон под нашими полками: слева высоко, к середине сходит на равнину. */
const slope = (high: number): string => {
  const top = 160 - high;
  return path(`M0 ${top - 6}Q70 ${top - 10} 140 ${top + 8}T236 160`) +
    path(Array.from({ length: 9 }, (_, i) => `M${8 + i * 21} ${round(top + 6 + i * i * 0.55)}l${8 + i} ${round(17 + shake(i) * 3)}`).join(''), 'lo-thin');
};

/** Стена форта в разрезе: зубцы, кладка, площадка, на которой стоят пушки. Пролом — край осыпался. */
function wall(x: number, state: NonNullable<Scene['wall']>[1]): string {
  if (state === 'hole') return stretch(x, x + 24) + stretch(x + HOLE, WIDE) + rubble(x + 18, 160) + wheel(x + 52, 148);
  const [top, low] = [88, 160];
  const broken = state === 'broken';
  const from = broken ? x + 88 : x;
  const to = state === 'yard' ? x + 50 : state === 'ours' ? x + 164 : WIDE;
  return stretch(from, to, x) + (broken ? pen([[from, top - 2], [from - 6, top + 16], [from + 5, top + 30], [from - 9, top + 48], [from - 4, low]]) + rubble(x, low) : '');
}
/** Кусок стены: зубцы и кладка; ряды кладки считаем от `x`. */
function stretch(from: number, to: number, x = from): string {
  const [top, low] = [88, 160];
  const teeth = Array.from({ length: Math.floor((to - 6 - from) / 26) }, (_, i) => `h14v7h12v-7`).join('');
  const rows = [0, 1, 2, 3].map((row) => Array.from({ length: 16 }, (_, i) => {
    const at = x + 6 + i * 22 + (row % 2) * 11;
    return at < from + 4 || at > to - 16 ? '' : `M${at} ${top + 16 + row * 15}h13v6`;
  }).join('')).join('');
  return path(`M${from} ${low}V${top - 2}${teeth}H${to}V${low}z`, 'lo-wall') + path(rows, 'lo-thin');
}
const rubble = (x: number, low: number): string => [[8, 0, 9], [24, 1, 12], [44, -1, 8], [60, 1, 11], [30, -11, 9], [52, -12, 10], [74, -8, 12]].map(([dx, dy, r]) => path(`M${x + dx!} ${low + dy!}l${r! * 0.3} ${-r! * 0.8}l${r! * 0.8} -2l${r! * 0.5} ${r! * 0.7}z`, 'lo-leaf')).join('');
/** Колесо сбитой пушки. */
const wheel = (x: number, y: number): string => path(`M${x - 13} ${y}a13 13 0 1 0 26 0a13 13 0 1 0 -26 0M${x - 13} ${y}h26M${x} ${y - 13}v26M${x - 9} ${y - 9}l18 18M${x + 9} ${y - 9}l-18 18`);

const land: Readonly<Record<NonNullable<Scene['land']>, () => string>> = {
  forest: () => ground() + [[18, 118, 1.25], [112, 104, 1.1], [206, 96, 1.2], [252, 90, 0.95], [296, 100, 1.1], [384, 112, 1.25]].map(([x, y, k]) => tree(x!, y!, k!)).join(''),
  hills: () => ground() + slope(62),
  mountains: () => peak(238, 92, 104, 60) + peak(326, 100, 130, 76) + ground() + slope(54),
};

/** Всё, что за полками. */
export const scenery = ({ land: kind, wall: fort }: Scene): string => (kind ? land[kind]() : ground()) + (fort ? wall(...fort) : '');

/** Стрелка пером: идут — двойная черта, стреляют — пунктир, у ружей и пушек с дымком, встали или не достали — черта поперёк. */
export function stroke({ how, foe, from: [ax, ay], to: [bx, by], bend = 0 }: Mark): string {
  const [cx, cy] = [(ax + bx) / 2, (ay + by) / 2 + bend * 1.6];
  const turn = Math.atan2(by - cy, bx - cx);
  const at = (back: number, side: number): string => `${round(bx - back * Math.cos(turn) - side * Math.sin(turn))} ${round(by - back * Math.sin(turn) + side * Math.cos(turn))}`;
  const line = `M${ax} ${ay}Q${round(cx)} ${round(cy)} ${bx} ${by}`;
  const head = how === 'halt' || how === 'spent' ? `M${at(2, 13)}L${at(2, -13)}M${at(-3, 11)}L${at(-3, -11)}` : `M${at(13, 7)}Q${at(5, 1.5)} ${bx} ${by}Q${at(5, -1.5)} ${at(13, -7)}`;
  const smoke = how === 'fire' ? path(`M${ax - 5} ${ay + 5}q-7 -4 -1 -9q1 -8 9 -5q8 -1 6 7q3 7 -5 7q-5 3 -9 0z`, 'lo-puff') : '';
  return `<g class="${foe ? 'lo-foe' : 'lo-our'}">${path(line, how === 'go' || how === 'halt' ? 'lo-go' : 'lo-shot')}${path(head, 'lo-go')}${smoke}</g>`;
}
