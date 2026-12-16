// Виды клеток Grid v1 (docs/grid-v1.md, раздел 3): как называется, что даёт, каким цветом и значком показана.

export interface Terrain {
  readonly name: string;
  /** Ресурс клетки в игре; пусто — нет. */
  readonly resource: string;
  readonly fill: string;
  /** Значок в рамке 20×20; пусто — без значка. */
  readonly glyph: string;
}

const line = (d: string, color: string, width = 2): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const dots = (list: readonly (readonly [number, number, number])[], fill: string, stroke = 'none'): string =>
  list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`).join('');
const hump = (fill: string, stroke: string): string => `<path d="M2 16Q10 4 18 16Z" fill="${fill}" stroke="${stroke}"/>`;

export const TERRAIN: Readonly<Record<string, Terrain>> = {
  '~': { name: 'море', resource: 'рыба для порта рядом', fill: '#9cc3dd', glyph: '' },
  '.': { name: 'равнина', resource: '', fill: '#dbe8b4', glyph: '' },
  g: { name: 'пашня', resource: 'зерно', fill: '#f0dc7a', glyph: line('M5 17V7M10 17V4M15 17V7M5 7l-2-2M5 7l2-2M10 4l-2-2M10 4l2-2M15 7l-2-2M15 7l2-2', '#8a6d00', 1.6) },
  p: { name: 'пастбище', resource: 'мясо', fill: '#b9dc8a', glyph: '<rect x="3" y="8" width="11" height="6" rx="2" fill="#7b4a2a"/><rect x="12" y="5" width="5" height="5" rx="1.5" fill="#7b4a2a"/>' + line('M5 14v3M12 14v3', '#7b4a2a') },
  h: { name: 'плодородные холмы', resource: 'шерсть', fill: '#a9cf7e', glyph: hump('#7da453', '#4f7a2c') + dots([[10, 13, 3]], '#fff', '#555') },
  r: { name: 'конный выгон', resource: 'лошади', fill: '#cfe39a', glyph: line('M6 16V9a4 4 0 0 1 8 0v7', '#5b3a1a', 2.6) },
  s: { name: 'кустарник', resource: 'древесина', fill: '#c6d08c', glyph: dots([[7, 13, 3], [13, 10, 2.5]], '#6b8f3a') },
  F: { name: 'лес', resource: 'древесина', fill: '#7fb37a', glyph: '<path d="M10 2L16 13H4Z" fill="#1f5d2c"/><rect x="9" y="13" width="2" height="4" fill="#5b3a1a"/>' },
  b: { name: 'голые холмы', resource: 'руда после разведки', fill: '#d2c19a', glyph: hump('#a08a63', '#6f5c3a') },
  M: { name: 'горы', resource: 'руда после разведки', fill: '#bcbcc4', glyph: '<path d="M2 17L10 3L18 17Z" fill="#70707a"/><path d="M10 3L12.8 8L10 7L7.2 8Z" fill="#fff"/>' },
  w: { name: 'болото', resource: 'олово после разведки', fill: '#9dbcae', glyph: line('M3 8h6M11 11h6M4 14h7', '#3f6f73') },
  u: { name: 'тростник', resource: 'сахарный тростник', fill: '#bfe0a0', glyph: line('M6 17V4M10 17V3M14 17V4M6 9l3-2M10 8l3-2', '#2f7d32', 1.6) },
  t: { name: 'табак', resource: 'табак', fill: '#cbd58c', glyph: '<path d="M10 3C16 7 16 13 10 17C4 13 4 7 10 3Z" fill="#6f8b2e"/>' + line('M10 5V16', '#3d5216', 1) },
  c: { name: 'хлопок', resource: 'хлопок', fill: '#dfe8c4', glyph: dots([[7, 9, 3], [13, 9, 3], [10, 14, 3]], '#fff', '#777') },
  n: { name: 'тундра', resource: 'меха', fill: '#dfe8ee', glyph: line('M10 3v14M3 10h14M5 5l10 10M15 5L5 15', '#6f8fa6', 1.4) },
  i: { name: 'пряности', resource: 'пряности', fill: '#ead2aa', glyph: dots([[6, 12, 2.5], [11, 7, 2.5], [14, 13, 2.5]], '#b5351c') },
  d: { name: 'пустыня', resource: 'алмазы после разведки', fill: '#f1e2b0', glyph: line('M2 13q4-6 8 0t8 0', '#b58b2e') },
  '?': { name: 'не задано', resource: '', fill: '#e3e3e3', glyph: '' },
};

/** Месторождение: цвет кружка и подпись. */
export const DEPOSITS: Readonly<Record<string, readonly [color: string, sign: string, name: string]>> = {
  iron: ['#6b6b6b', 'Fe', 'железо'],
  coal: ['#222222', 'C', 'уголь'],
  copper: ['#b8642a', 'Cu', 'медь'],
  tin: ['#7f96a2', 'Sn', 'олово'],
  silver: ['#9aa3a8', 'Ag', 'серебро'],
  gold: ['#c99700', 'Au', 'золото'],
  gems: ['#1f9d63', 'Gm', 'самоцветы'],
  diamonds: ['#2f9fd0', 'Dm', 'алмазы'],
};

/** Гражданский отряд: буква на фишке и название. */
export const UNITS: Readonly<Record<string, readonly [sign: string, name: string]>> = {
  builder: ['С', 'строитель'],
  engineer: ['И', 'инженер'],
  explorer: ['Р', 'старатель (разведка)'],
  railBuilder: ['П', 'путеец'],
  merchant: ['К', 'купец'],
  // Виды из примеров Grid v1, до контракта версии 2.
  wood: ['Л', 'лесоруб'],
  farm: ['Ф', 'фермер'],
  scout: ['Р', 'разведчик'],
};

export const WORKS: Readonly<Record<string, string>> = { level: 'подъём уровня', road: 'дорога', rail: 'рельсы', port: 'порт', town: 'улучшение города', fort: 'подъём форта' };
