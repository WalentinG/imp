// Генератор мира. Вход: номер мира, тип, настройки. Выход: данные мира.
// Здесь нет ни экрана, ни картинок, ни случайности, кроме номера мира: модуль одинаково работает
// в браузере, в Node и в телефоне, а один и тот же вход всегда даёт один и тот же мир.

export { generate, STAGES, WorldBuilder } from './orchestration/world.js';
export type { GenerateOptions, World } from './orchestration/world.js';
export { ALL_LAYERS, DEFAULT_CONFIG, merge } from './core/config.js';
export type { DeepPartial, SurfaceLayers, WorldConfig, WorldOptions } from './core/config.js';
export { REALM_SIZE, WORLD_KINDS, worldSize } from './core/context.js';
export type { Ctx, WorldKind } from './core/context.js';
export type * from './core/contracts.js';
export { ss } from './core/noise.js';
export type { Noise } from './core/noise.js';
export type { StageStats } from './core/pipeline.js';
export { Occupied } from './core/occupancy.js';
export { treePool, groupPool } from './vegetation/forest/composition.js';
export { ATLASES, PX_PER_CELL, SPRITES } from './assets/sprites.js';
export { DEFAULT_TREE_CATALOG, pickTree, registerTreeCatalog, treeCatalog } from './vegetation/forest/assets.js';
export type { TreeAge, TreeAsset, TreeCatalog, TreeCategory, TreeForm, TreePool, TreePoolName } from './vegetation/forest/assets.js';
export type { ForestConfig } from './vegetation/forest/config.js';
export { makeSite, SPECIES } from './vegetation/forest/ecology.js';
