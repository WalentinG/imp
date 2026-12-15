// Сцены по чертежу: тип мира → чертёж. Этапы генератора спрашивают чертёж здесь и не знают о конкретных сценах.
import type { WorldKind } from '../core/context.js';
import type { Blueprint } from './kit.js';
import { ISLAND } from './island.js';
import { TOWN } from './town.js';

export type { Blueprint };

const BLUEPRINTS: Partial<Record<WorldKind, Blueprint>> = { town: TOWN, island: ISLAND };

/** Чертёж сцены или null, если мир строится по правилам. */
export function blueprintOf(kind: WorldKind): Blueprint | null {
  return BLUEPRINTS[kind] ?? null;
}
