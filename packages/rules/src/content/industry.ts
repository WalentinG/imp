// Числа промышленности: рецепты, рабочие, цены найма и обучения.
// Источник: «Свод правил — промышленность», разделы 2–4; город — «Железные дороги и города», раздел 2. [И] — число с вики, [Н] — наше.

import type { Bundle, Good } from './goods.ts';

export interface Recipe {
  readonly input: Bundle;
  readonly output: Good;
  /** Р2: 1 труд на единицу сырья. */
  readonly labor: number;
}

const recipe = (input: Bundle, output: Good): Recipe =>
  Object.freeze({ input: Object.freeze(input), output, labor: Object.values(input).reduce((sum, n) => sum + n, 0) });

/** Р1: рецепты. Порядок таблицы — порядок, в котором им достаётся труд (Х2). */
export const RECIPES = Object.freeze({
  lumber: recipe({ timber: 2 }, 'lumber'),
  paper: recipe({ timber: 2 }, 'paper'),
  castIron: recipe({ iron: 2 }, 'castIron'),
  clothWool: recipe({ wool: 2 }, 'cloth'),
  bronze: recipe({ copper: 1, tin: 1 }, 'bronze'),
  clothCotton: recipe({ cotton: 2 }, 'cloth'),
  steel: recipe({ iron: 1, coal: 1 }, 'steel'),
  sugar: recipe({ sugarCane: 2 }, 'sugar'),
  cigars: recipe({ tobacco: 2 }, 'cigars'),
  hats: recipe({ furs: 2 }, 'hats'),
});
export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.freeze(Object.keys(RECIPES)) as readonly RecipeId[];
export const isRecipe = (name: string): name is RecipeId => (RECIPE_IDS as readonly string[]).includes(name);

/** Ж13: что делает улучшенный город, в порядке, в котором рецептам достаются ресурсы области. */
export const TOWN_RECIPES: readonly RecipeId[] = ['steel', 'bronze', 'clothWool', 'lumber', 'castIron'];
/** Й36: что ещё делает город Нового Света, после остальных [М]. */
export const NEW_WORLD_TOWN_RECIPES: readonly RecipeId[] = ['clothCotton', 'sugar', 'cigars', 'hats'];
/** Ж11: на 1 материал города уходит столько закладок обычного рецепта: 4 ресурса вместо 2 [М]. */
export const TOWN_BATCH = 2;

/** Уровни рабочих от низшего к высшему. */
export const WORKER_LEVELS = ['peasant', 'apprentice', 'journeyman', 'master'] as const;
export type WorkerLevel = (typeof WORKER_LEVELS)[number];

export interface WorkerSpec {
  /** Л1: труд за ход [М]. */
  readonly labor: number;
  /** Е8: своя роскошь; крестьянину не нужна [М]. */
  readonly luxury: Good | null;
  /** Л3, Л7: цена найма крестьянина или обучения НА этот уровень, за одного [И]. */
  readonly cost: Bundle;
}

const worker = (labor: number, luxury: Good | null, cost: Bundle): WorkerSpec => Object.freeze({ labor, luxury, cost: Object.freeze(cost) });

export const WORKERS: Readonly<Record<WorkerLevel, WorkerSpec>> = Object.freeze({
  peasant: worker(1, null, { cloth: 2 }),
  apprentice: worker(4, 'sugar', { paper: 1, money: 100 }),
  journeyman: worker(6, 'cigars', { paper: 5, money: 500 }),
  master: worker(8, 'hats', { paper: 10, money: 1000 }),
});

/** Л2: крестьян у державы в начале партии [И]. */
export const START_PEASANTS = 4;
