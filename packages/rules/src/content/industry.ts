// Числа промышленности: рецепты, рабочие, цены найма и обучения.
// Источник: «Свод правил — промышленность», разделы 2–4. [И] — число с вики, [Н] — наше.

import type { Bundle, Good } from './goods.ts';

export interface Recipe {
  readonly input: Bundle;
  readonly output: Good;
  /** Р2: 1 труд на единицу сырья. */
  readonly labor: number;
  /** Р6: открыт с начала партии, если настройка не говорит иначе; остальные открывает наука [М]. */
  readonly open: boolean;
}

const recipe = (input: Bundle, output: Good, open: boolean): Recipe =>
  Object.freeze({ input: Object.freeze(input), output, labor: Object.values(input).reduce((sum, n) => sum + n, 0), open });

/** Р1: рецепты. Порядок таблицы — порядок, в котором им достаётся труд (Х2). */
export const RECIPES = Object.freeze({
  lumber: recipe({ timber: 2 }, 'lumber', true),
  paper: recipe({ timber: 2 }, 'paper', true),
  castIron: recipe({ iron: 2 }, 'castIron', true),
  clothWool: recipe({ wool: 2 }, 'cloth', true),
  bronze: recipe({ copper: 1, tin: 1 }, 'bronze', true),
  clothCotton: recipe({ cotton: 2 }, 'cloth', false),
  steel: recipe({ iron: 1, coal: 1 }, 'steel', false),
  sugar: recipe({ sugarCane: 2 }, 'sugar', false),
  cigars: recipe({ tobacco: 2 }, 'cigars', false),
  hats: recipe({ furs: 2 }, 'hats', false),
});
export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.freeze(Object.keys(RECIPES)) as readonly RecipeId[];
export const isRecipe = (name: string): name is RecipeId => (RECIPE_IDS as readonly string[]).includes(name);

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
/** Л10: верхний уровень до этапа науки, если настройка партии не говорит иначе: 1 — только крестьяне [Н]. */
export const DEFAULT_MAX_WORKER_LEVEL = 1;
