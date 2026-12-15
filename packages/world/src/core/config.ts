// Настройки мира собраны из настроек модулей. У каждого модуля свой раздел и свой файл config.ts;
// все числа, от которых зависит мир, лежат там, а не в алгоритмах.

import { COAST_ROCKS, type CoastRocksConfig } from '../coast/config.js';
import { GEOGRAPHY, type GeographyConfig } from '../geography/config.js';
import { ROCKS, type RocksConfig } from '../nature/config.js';
import { REALM, type RealmConfig } from '../political/config.js';
import { STREAMS, type StreamsConfig } from '../hydrology/config.js';
import { LANDFORM, MOUNTAINS, RELIEF, SHORE_SLOPE, type LandformConfig, type MountainsConfig, type ReliefConfig, type ShoreSlopeConfig } from '../terrain/config.js';
import { UNDERGROWTH, type UndergrowthConfig } from '../vegetation/config.js';
import { FOREST, type ForestConfig } from '../vegetation/forest/config.js';
import type { Outputs } from './contracts.js';
import type { Ctx, WorldKind } from './context.js';
import type { Stage } from './pipeline.js';

export interface WorldConfig {
  geography: GeographyConfig;
  relief: ReliefConfig;
  landform: LandformConfig;
  streams: StreamsConfig;
  mountains: MountainsConfig;
  shoreSlope: ShoreSlopeConfig;
  forest: ForestConfig;
  undergrowth: UndergrowthConfig;
  rocks: RocksConfig;
  coastRocks: CoastRocksConfig;
  realm: RealmConfig;
}
export const DEFAULT_CONFIG: WorldConfig = {
  geography: GEOGRAPHY, relief: RELIEF, landform: LANDFORM, streams: STREAMS, mountains: MOUNTAINS, shoreSlope: SHORE_SLOPE,
  forest: FOREST, undergrowth: UNDERGROWTH, rocks: ROCKS, coastRocks: COAST_ROCKS, realm: REALM,
};

/**
 * Какие слои учитывать при расчёте высот и расстановке. По умолчанию все.
 * Нужны странице-просмотрщику, чтобы показывать слои по отдельности; игре менять их незачем.
 */
export interface SurfaceLayers {
  /** 02: холмы, хребты, предгорья. Без него суша плоская. */
  relief: boolean;
  /** 03: мелкая фактура рельефа. */
  erosion: boolean;
  /** 06: переменная ширина спуска к воде, зубцы, островки, береговые скалы. */
  coast: boolean;
  /** 08: долины рек; лес и камни учитывают русло. */
  rivers: boolean;
}
export const ALL_LAYERS: SurfaceLayers = { relief: true, erosion: true, coast: true, rivers: true };

/** Полные настройки одного мира. */
export interface WorldOptions {
  /** Номер мира. Один номер, тип и настройки всегда дают один и тот же мир. */
  seed: number;
  kind: WorldKind;
  /** Размер мира в клетках; без него размер задан типом. */
  size?: number;
  config: WorldConfig;
  layers: SurfaceLayers;
}

export type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

/** Накладывает частичные настройки на полные; массивы заменяются целиком. Исходный объект не меняется. */
export function merge<T>(base: T, patch: DeepPartial<T> | undefined): T {
  if (patch === undefined) return base;
  if (Array.isArray(patch) || typeof patch !== 'object' || patch === null || typeof base !== 'object' || base === null) return patch as T;
  const out = { ...base } as Record<string, unknown>;
  for (const k of Object.keys(patch)) out[k] = merge((base as Record<string, unknown>)[k], (patch as Record<string, unknown>)[k] as never);
  return out as T;
}

/** Объявление этапа с проверкой типов: имя, что читает, от каких настроек зависит, что считает. */
export function stage<K extends keyof Outputs, D extends keyof Outputs, P>(s: Stage<WorldOptions, Ctx, Outputs, K, D, P>): Stage<WorldOptions, Ctx, Outputs, K, D, P> {
  return s;
}
