// Науки: ярусы, цены, числа проектов и что открыто без наук. Источник: «Свод правил — наука», разделы 1–3 и 5. Сама таблица — techTable.ts.

import type { Bundle, Good } from './goods.ts';
import type { TechRow } from './techRow.ts';
import { TECH_TABLE } from './techTable.ts';

export type TechId = keyof typeof TECH_TABLE;
export const TECH_IDS = Object.freeze(Object.keys(TECH_TABLE)) as readonly TechId[];
export const isTech = (name: string): name is TechId => (TECH_IDS as readonly string[]).includes(name);

export interface Tech extends TechRow {
  readonly needs: readonly TechId[];
  /** У4: 1 без предшественников, иначе на 1 больше самого высокого из них. */
  readonly tier: number;
  /** У4: цена в долларах. */
  readonly price: number;
  readonly boost: number;
  readonly slots: number;
  readonly levels: Bundle;
  readonly credit: number;
  readonly discount: number;
}

/** У4: долларов за ярус [Н]. */
const TIER_PRICE = 200;

// Здесь же tsc проверяет, что все предшественники есть в таблице.
const ROWS: Readonly<Record<TechId, TechRow & { readonly needs: readonly TechId[] }>> = TECH_TABLE;
const tierOf = (id: TechId): number => 1 + Math.max(0, ...ROWS[id].needs.map(tierOf));

export const TECHS = Object.freeze(
  Object.fromEntries(
    TECH_IDS.map((id) => {
      const { needs, boost = 0, slots = 0, levels = {}, credit = 0, discount = 0, ...opens } = ROWS[id];
      const tier = tierOf(id);
      return [id, Object.freeze({ ...opens, needs, tier, price: TIER_PRICE * tier, boost, slots, levels: Object.freeze(levels), credit, discount })];
    }),
  ),
) as Readonly<Record<TechId, Tech>>;

/** У2: проектов одновременно [М]. */
export const PROJECTS = 3;
/** У5: сколько процентов цены можно вложить в проект за ход [Н]. */
export const MAX_PAYMENT = 20;
/** У9: сколько процентов цены за ход даёт каждая держава, которая науку уже знает [Н]. */
export const FOREIGN_KNOWLEDGE = 1;

/** У15, У16: предел уровня без наук — 1, а уголь не строится вовсе [М]. */
export const levelWithoutScience = (good: Good): number => (good === 'coal' ? 0 : 1);
