// Науки: ярусы, цены, числа проектов и что открыто без наук. Источник: «Свод правил — наука», разделы 1–3 и 5. Сами таблицы — techTable.ts и techTableNewWorld.ts.

import type { Bundle, Good } from './goods.ts';
import type { TechRow } from './techRow.ts';
import { TECH_TABLE } from './techTable.ts';
import { NEW_WORLD_TABLE } from './techTableNewWorld.ts';

/** Науки Нового Света стоят последними. */
const TABLE = { ...TECH_TABLE, ...NEW_WORLD_TABLE };

export type TechId = keyof typeof TABLE;
export const TECH_IDS = Object.freeze(Object.keys(TABLE)) as readonly TechId[];
/** Й47: наука, которой на карте без Нового Света нет. */
export const isNewWorldTech = (id: TechId): boolean => id in NEW_WORLD_TABLE;
export const isTech = (name: string): name is TechId => (TECH_IDS as readonly string[]).includes(name);

export interface Tech extends TechRow {
  readonly needs: readonly TechId[];
  readonly newWorldNeeds?: readonly TechId[];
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
const ROWS: Readonly<Record<TechId, TechRow & { readonly needs: readonly TechId[]; readonly newWorldNeeds?: readonly TechId[] }>> = TABLE;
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
/** У9: сколько процентов цены (сниженной, У30) за ход даёт каждая держава, которая науку уже знает [Н]. */
export const FOREIGN_KNOWLEDGE = 1;
/** У30: на сколько процентов наука дешевле отставшему: за каждую знающую державу, за каждый ход с первого открытия, предел второй части и предел всей скидки [Н]. */
export const CATCH_UP = { power: 10, turn: 2, maxTurns: 40, max: 80 };

/** У15, У16: предел уровня без наук — 1, а уголь не строится вовсе [М]. */
export const levelWithoutScience = (good: Good): number => (good === 'coal' ? 0 : 1);
