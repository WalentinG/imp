// Иконки: один лист `icons.webp`, 7 × 10 клеток по 64 точки; порядок имён — как на листе.
import { el } from './dom.ts';

const [COLS, ROWS] = [7, 10];

/** Товары — их имена в `content`; отряды и классы кораблей — тоже; вкладки — их русские названия; `terrain:` — знак клетки, `arm:` — род войск. */
export const ICONS = [
  'grain', 'meat', 'wool', 'horses', 'timber', 'iron', 'coal',
  'copper', 'tin', 'fish', 'lumber', 'castIron', 'paper', 'cloth',
  'bronze', 'steel', 'cotton', 'sugarCane', 'tobacco', 'furs', 'sugar',
  'cigars', 'hats', 'spices', 'silver', 'gold', 'gems', 'diamonds',
  'money', 'builder', 'engineer', 'explorer', 'railBuilder', 'merchant', 'ship:merchant',
  'ship:fast', 'ship:battle', 'Карта', 'Хозяйство', 'Рынок', 'Наука', 'Страны',
  'terrain:M', 'terrain:b', 'terrain:w', 'terrain:d', 'capital', 'town', 'port',
  'fort', 'work', 'consulate', 'embassy', 'peasant', 'apprentice', 'journeyman',
  'master', 'arm:lightInfantry', 'arm:lineInfantry', 'arm:heavyInfantry', 'arm:archers', 'arm:heavyCavalry', 'arm:lanceCavalry',
  'arm:lightCavalry', 'arm:lightArtillery', 'arm:heavyArtillery',
] as const;

const placeOf = (name: string): readonly [col: number, row: number] | null => {
  const at = (ICONS as readonly string[]).indexOf(name);
  return at < 0 ? null : [at % COLS, Math.floor(at / COLS)];
};

/** Иконка в строке текста; имени нет на листе — `null`, `el` его пропустит. Для чтения с экрана она не нужна: рядом всегда есть слово. */
export function icon(name: string): HTMLElement | null {
  const place = placeOf(name);
  if (!place) return null;
  const node = el('i', { className: 'ico', ariaHidden: 'true' });
  node.style.backgroundPosition = `${(place[0] * 100) / (COLS - 1)}% ${(place[1] * 100) / (ROWS - 1)}%`;
  return node;
}
