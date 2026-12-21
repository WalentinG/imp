// Курсор карты: стрелка и значок приказа — что сделает нажатие. Курсор — картинка SVG без внешних файлов, поэтому иконки листа вписаны в неё данными.
import { iconPlace } from './icons.ts';
import { SIGNS } from './mapSigns.ts';

const COLS = 7;
/** Стрелка с остриём в 1,1 — там и точка нажатия. */
const ARROW = '<path d="M1 1V18L5.200 14.200L8.200 21L11 19.800L8.100 13.200H13.600Z" fill="#fff" stroke="#111" stroke-width="1.300" stroke-linejoin="round"/>';
const STEP = 20;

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
  // Значки справа снизу от стрелки, первый сверху; несколько — будет выбор у клетки.
  const discs = shown.map((inside, i) => `<g transform="translate(${21 + i * STEP} 21)"><circle r="11.800" fill="#1c1710"/><circle r="10.600" fill="#fffaf0"/><g transform="scale(.82)">${inside}</g></g>`).reverse();
  const [w, h] = [34 + (shown.length - 1) * STEP, 34];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${discs.join('')}${ARROW}</svg>`;
  const value = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 1 1, pointer`;
  made.set(key, value);
  return value;
}
