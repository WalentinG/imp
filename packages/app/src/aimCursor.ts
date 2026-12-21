// Курсор карты — значок приказа: что сделает нажатие. Точка нажатия — середина первого значка. Курсор — картинка SVG без внешних файлов, поэтому иконки листа вписаны в неё данными.
import { iconPlace } from './icons.ts';
import { SIGNS } from './mapSigns.ts';

const COLS = 7;
const STEP = 22;
/** Радиус значка: курсор не выше 32 точек — больше браузер может не показать. */
const R = 15;

let sheet: HTMLImageElement | null = null;
const crops = new Map<string, string>();
/** Иконка листа картинкой-данными; лист ещё грузится — `null`, а `ready` позовут, когда он придёт. */
function cropOf(name: string, ready: () => void): string | null {
  const known = crops.get(name);
  if (known) return known;
  const place = iconPlace(name);
  if (!place) return null;
  if (!sheet) {
    sheet = new Image();
    sheet.src = 'icons.webp';
  }
  if (!sheet.complete || !sheet.naturalWidth) {
    sheet.addEventListener('load', ready, { once: true });
    return null;
  }
  const side = sheet.naturalWidth / COLS;
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  canvas.getContext('2d')!.drawImage(sheet, place[0] * side, place[1] * side, side, side, 0, 0, 64, 64);
  crops.set(name, canvas.toDataURL());
  return crops.get(name)!;
}

const made = new Map<string, string>();
/** Значение `cursor` для значков приказов; пусто — `null`. Иконка листа ещё не готова — пока рука, потом `ready`. */
export function aimCursor(signs: readonly string[], ready: () => void): string | null {
  if (!signs.length) return null;
  const key = signs.join(' ');
  const known = made.get(key);
  if (known) return known;
  const insides = signs.map((sign) => {
    if (SIGNS[sign]) return SIGNS[sign];
    const data = cropOf(sign, ready);
    return data === null ? (iconPlace(sign) ? null : '') : `<image href="${data}" x="-9.500" y="-9.500" width="19" height="19"/>`;
  });
  if (insides.some((i) => i === null)) return 'pointer';
  const shown = insides.filter(Boolean) as string[];
  if (!shown.length) return 'pointer';
  // Первый значок — под точкой нажатия, остальные правее: будет выбор у клетки.
  const discs = shown.map((inside, i) => `<g transform="translate(${R + 1 + i * STEP} ${R + 1})"><circle r="${R}" fill="#1c1710"/><circle r="${R - 1.6}" fill="#fffaf0"/><circle r="${R - 1.6}" fill="none" stroke="#8fdcff" stroke-width="1.400" opacity=".9"/><g transform="scale(1.05)">${inside}</g></g>`).reverse();
  const [w, h] = [2 * R + 2 + (shown.length - 1) * STEP, 2 * R + 2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${discs.join('')}</svg>`;
  const value = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${R + 1} ${R + 1}, pointer`;
  made.set(key, value);
  return value;
}
