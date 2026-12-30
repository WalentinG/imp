// Курсор карты — инструмент выбранного: у строителя топор, у инженера дорога, у корабля штурвал. Над местом приказа он становится знаком того, что сделает нажатие; где приказать нечего или нет товара — тот же инструмент бледный, с красным запретом.
// Картинка SVG без внешних файлов, точка нажатия — середина знака.
import { SIGNS } from './mapSigns.ts';

/** Инструмент выбранного, пока курсор не над местом приказа. */
const TOOLS: Readonly<Record<string, string>> = { builder: 'axe', engineer: 'road', explorer: 'spyglass', railBuilder: 'rail', merchant: 'buy', fleet: 'sail', army: 'march' };
/** Чем строитель берёт товар клетки; прочее, хлев и конюшню, строит молотом. */
const HANDS: Readonly<Record<string, string>> = {
  timber: 'axe',
  ...Object.fromEntries(['grain', 'cotton', 'sugarCane', 'tobacco', 'spices'].map((good) => [good, 'sickle'])),
  ...Object.fromEntries(['iron', 'coal', 'copper', 'tin', 'silver', 'gold', 'gems', 'diamonds'].map((good) => [good, 'prospect'])),
};

/** Имя знака курсора для ответа клетки. */
function toolOf(sign: string, kind: string): string {
  if (sign === 'ship:battle') return 'spyglass';
  if (SIGNS[sign]) return sign;
  return kind === 'merchant' ? 'buy' : HANDS[sign] ?? 'improve';
}

/** Сторона картинки: больше 32 точек браузер прячет только у самого края окна, а там рамка. */
const SIDE = 48;
/** Красный запрет в углу курсора; тот же — у курсора «Договоров». */
export const BAN = '<circle r="5.200" fill="#fff8ea" stroke="#fff8ea" stroke-width="3.600"/><circle r="5.200" fill="none" stroke="#c22d1f" stroke-width="2.300"/><path d="M-3.500 -3.500L3.500 3.500" stroke="#c22d1f" stroke-width="2.300"/>';
/** У WebP кайма уже есть. Дополнительная обводка нужна только векторным знакам. */
const drawn = (name: string, x: number, size: number, off: boolean): string => {
  const art = SIGNS[name]!;
  const halo = art.startsWith('<image') ? '' : `<g class="h">${art}</g>`;
  return `<g transform="translate(${x} ${SIDE / 2}) scale(${size})"${off ? ' opacity=".8"' : ''}>${halo}${art}</g>`;
};

const made = new Map<string, string>();
/** Значение `cursor`: `signs` — ответ клетки, `kind` — кто выбран; ничего не выбрано — `null`. */
export function aimCursor(signs: readonly string[], kind: string | null): string | null {
  if (!kind) return null;
  const key = `${kind} ${signs.join(' ')}`;
  const known = made.get(key);
  if (known) return known;
  const off = !signs.length || signs.every((sign) => sign.startsWith('no:'));
  const names = signs.length ? [...new Set(signs.map((sign) => toolOf(sign.replace(/^no:/, ''), kind)))].slice(0, 2) : [TOOLS[kind] ?? 'move'];
  // Два приказа — два знака рядом: касание спросит, какой.
  const step = 27;
  const wide = SIDE + (names.length - 1) * step;
  const art = names.map((name, i) => drawn(name, SIDE / 2 + i * step, names.length > 1 ? 1.2 : 1.65, off)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${SIDE}" viewBox="0 0 ${wide} ${SIDE}"><style>.h *{stroke:#fff8ea;stroke-width:3px;stroke-linejoin:round}</style>${art}${off ? `<g transform="translate(${SIDE - 9} ${SIDE - 9}) scale(.9)">${BAN}</g>` : ''}</svg>`;
  const value = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${SIDE / 2} ${SIDE / 2}, pointer`;
  made.set(key, value);
  return value;
}
