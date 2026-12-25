// Иконки: один лист `icons.webp`, 7 × 9 клеток по 128 точки; порядок имён — как на листе.
import { el } from './dom.ts';

const [COLS, ROWS] = [7, 9];

/** Товары — их имена в `content`; отряды и классы кораблей — тоже; вкладки — их русские названия; `terrain:` — знак клетки, `arm:` — род войск. */
export const ICONS = [
  'grain', 'meat', 'wool', 'horses', 'timber', 'iron', 'coal',
  'copper', 'tin', 'fish', 'lumber', 'castIron', 'paper', 'cloth',
  'bronze', 'steel', 'cotton', 'sugarCane', 'tobacco', 'furs', 'sugar',
  'cigars', 'hats', 'spices', 'silver', 'gold', 'gems', 'diamonds',
  'money', 'builder', 'engineer', 'explorer', 'railBuilder', 'merchant', 'ship:merchant',
  'ship:fast', 'ship:battle', 'Карта', 'Хозяйство', 'Рынок', 'Наука', 'Страны',
  'terrain:M', 'terrain:b', 'terrain:w', 'terrain:d', 'capital', 'town', 'port',
  'fort', 'work', 'consulate', 'embassy', 'arm:lightInfantry', 'arm:lineInfantry', 'arm:heavyInfantry', 'arm:archers', 'arm:heavyCavalry', 'arm:lanceCavalry',
  'arm:lightCavalry', 'arm:lightArtillery', 'arm:heavyArtillery',
] as const;

/** Где иконка на листе: столбец и ряд; нет её — null. */
export const iconPlace = (name: string): readonly [col: number, row: number] | null => {
  const at = (ICONS as readonly string[]).indexOf(name);
  return at < 0 ? null : [at % COLS, Math.floor(at / COLS)];
};

/** Та же иконка внутри рисунка SVG, стороной `size`, серединой в нуле. */
export function iconSvg(name: string, size: number): string | null {
  const place = iconPlace(name);
  return place && `<svg x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" viewBox="${place[0] * 64} ${place[1] * 64} 64 64"><image href="icons.webp" width="${COLS * 64}" height="${ROWS * 64}"/></svg>`;
}

/** Иконка в строке текста; имени нет на листе — `null`, `el` его пропустит. Для чтения с экрана она не нужна: рядом всегда есть слово. */
export function icon(name: string): HTMLElement | null {
  const place = iconPlace(name);
  if (!place) return null;
  // Алмаз сверкает и на экранах, как на карте (`gleam.ts`).
  const node = el('i', { className: name === 'diamonds' ? 'ico gleam' : 'ico', ariaHidden: 'true' });
  node.style.backgroundPosition = `${(place[0] * 100) / (COLS - 1)}% ${(place[1] * 100) / (ROWS - 1)}%`;
  return node;
}
