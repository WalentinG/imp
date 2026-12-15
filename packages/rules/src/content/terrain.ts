// Виды клеток Старого Света. Источник: «Свод правил — земля и перевозки», раздел 2;
// коды — docs/grid-v1.md. Числа правятся здесь, не в коде модулей.

export type Resource = 'grain' | 'meat' | 'wool' | 'horses' | 'timber' | 'ore' | 'tin' | 'fish';

export interface Terrain {
  readonly code: string;
  readonly name: string;
  /** Что даёт клетка; null — ничего (равнина). */
  readonly resource: Resource | null;
  /** Предел уровня постройки (К3, К4). */
  readonly maxLevel: number;
  /** Ресурс виден только после разведки (К5). */
  readonly needsSurvey: boolean;
  readonly water: boolean;
}

const t = (
  code: string,
  name: string,
  resource: Resource | null,
  maxLevel: number,
  needsSurvey = false,
  water = false,
): Terrain => Object.freeze({ code, name, resource, maxLevel, needsSurvey, water });

export const TERRAIN: Readonly<Record<string, Terrain>> = Object.freeze({
  '~': t('~', 'море', 'fish', 0, false, true),
  '.': t('.', 'равнина', null, 0),
  g: t('g', 'пашня', 'grain', 4),
  p: t('p', 'пастбище', 'meat', 4),
  h: t('h', 'плодородные холмы', 'wool', 4),
  r: t('r', 'конный выгон', 'horses', 1),
  s: t('s', 'кустарник', 'timber', 1),
  F: t('F', 'лес', 'timber', 4),
  b: t('b', 'голые холмы', 'ore', 4, true),
  M: t('M', 'горы', 'ore', 4, true),
  w: t('w', 'болото', 'tin', 4, true),
});

/** Код клетки за краем видимой части карты: в игре её нет. */
export const OFF_MAP = '?';

export function terrainOf(code: string): Terrain {
  const terrain = TERRAIN[code];
  if (!terrain) throw new RangeError(`Неизвестный вид клетки: ${code}`);
  return terrain;
}
