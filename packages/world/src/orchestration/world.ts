// Сборка мира из этапов. Порядок в списке это порядок расчёта: этап может читать только те, что выше.

import { blueprintOf } from '../blueprint/index.js';
import { coastRocksStage } from '../coast/rocks.js';
import { ALL_LAYERS, DEFAULT_CONFIG, merge, type DeepPartial, type SurfaceLayers, type WorldConfig, type WorldOptions } from '../core/config.js';
import type { Field, Item, Massif, Outputs, Patch, Polyline, Pond, Realm, ShoreField, StageName, Built } from '../core/contracts.js';
import { type Ctx, makeCtx, type WorldKind } from '../core/context.js';
import { distToLines } from '../core/lines.js';
import type { Noise } from '../core/noise.js';
import { Pipeline, type StageStats } from '../core/pipeline.js';
import { coastStage } from '../geography/coast.js';
import { riversStage } from '../hydrology/rivers.js';
import { type Streams, streamsStage } from '../hydrology/streams.js';
import { landformStage } from '../terrain/landform.js';
import { realmStage } from '../political/realm.js';
import { rocksStage } from '../nature/rocks.js';
import { settlementStage } from '../settlements/settle.js';
import { heightStage } from '../terrain/height.js';
import { massifsStage, ridgesStage } from '../terrain/ridges.js';
import { forestFieldStage } from '../vegetation/forest/distribution.js';
import { plantTintStage } from '../vegetation/forest/light.js';
import { forestStage } from '../vegetation/forest/placement.js';
import { undergrowthStage } from '../vegetation/undergrowth.js';
import { itemsStage } from './items.js';


export const STAGES = [
  coastStage, ridgesStage, landformStage, massifsStage, riversStage, streamsStage, realmStage, settlementStage, heightStage,
  forestFieldStage, forestStage, undergrowthStage, rocksStage, coastRocksStage, plantTintStage, itemsStage,
] as const;

export interface GenerateOptions {
  /** Номер мира. */
  seed: number;
  kind: WorldKind;
  /** Размер мира в клетках. По умолчанию задан типом: 14 или 22. */
  size?: number;
  /** Отличия от настроек по умолчанию. */
  config?: DeepPartial<WorldConfig>;
  layers?: Partial<SurfaceLayers>;
}

/** Готовый мир одним объектом. Отрисовка только читает его. */
export interface World {
  seed: number;
  kind: WorldKind;
  /** Размер в клетках. */
  cols: number;
  rows: number;
  config: WorldConfig;
  layers: SurfaceLayers;
  ridges: Polyline[];
  rivers: Polyline[];
  /** Притоки и ширина рек по сети стока; пусто, если рельеф считается прежними формулами. */
  streams: Streams;
  roads: Polyline[];
  massifs: Massif[];
  placements: Built[];
  /** Плоские пятна земли у хозяйств: пашня, посевы, пастбища. */
  patches: Patch[];
  /** Пруды. */
  ponds: Pond[];
  /** Политическая карта; у миров без держав пустая. */
  realm: Realm;
  /** Все предметы на земле в порядке расстановки: расселение, накладки, лес, подлесок, камни, береговые скалы. */
  items: Item[];
  /** Шум этого мира. Отрисовка берёт его для фактуры, чтобы картинка тоже зависела только от номера. */
  noise: Noise;
  shore: ShoreField;
  /** Высота земли в точке; в море ноль, кроме островков у скалистого берега. */
  heightAt: Field;
  /** Расстояние до ближайшего хребта в клетках; 99, если хребтов нет. */
  ridgeDistance: Field;
  gentle: Field;
  beach: Field;
  islet(x: number, z: number, s: number): number;
  /** Плотность леса в точке, от 0 до 1. */
  forestDensity: Field;
}

/**
 * Мир с частичной перегенерацией. Этапы считаются при первом обращении; update меняет настройки
 * и сбрасывает только те этапы, которых это касается.
 */
export class WorldBuilder {
  private readonly pipe: Pipeline<WorldOptions, Ctx, Outputs>;

  constructor(opts: GenerateOptions, now?: () => number) {
    const full: WorldOptions = { seed: opts.seed, kind: opts.kind, size: opts.size, config: merge<WorldConfig>(blueprintOf(opts.kind) ? merge<WorldConfig>(DEFAULT_CONFIG, blueprintOf(opts.kind)!.config) : DEFAULT_CONFIG, opts.config), layers: { ...ALL_LAYERS, ...opts.layers } };
    const perf = (globalThis as { performance?: { now(): number } }).performance;
    const clock = now ?? (perf ? () => perf.now() : () => 0);
    this.pipe = new Pipeline<WorldOptions, Ctx, Outputs>(STAGES, full, (o) => makeCtx(o.seed, o.kind, o.size), clock);
  }

  get options(): WorldOptions { return this.pipe.options; }
  get context(): Ctx { return this.pipe.context; }
  /** Имена этапов в порядке расчёта. */
  get stages(): readonly StageName[] { return this.pipe.names; }
  /** Что читает этап. */
  depsOf(name: StageName): readonly StageName[] { return this.pipe.depsOf(name); }

  /** Результат одного этапа. */
  get<K extends StageName>(name: K): Outputs[K] { return this.pipe.get(name); }

  /** Меняет номер, тип, настройки или слои. Возвращает этапы, которые будут пересчитаны. */
  update(patch: Partial<GenerateOptions>): StageName[] {
    const o = this.pipe.options;
    return this.pipe.update({
      seed: patch.seed ?? o.seed,
      kind: patch.kind ?? o.kind,
      size: 'size' in patch ? patch.size : o.size,
      config: merge<WorldConfig>(o.config, patch.config),
      layers: { ...o.layers, ...patch.layers },
    });
  }

  /** Подменяет результат этапа готовым значением (для лабораторий и тестов). */
  pin<K extends StageName>(name: K, value: Outputs[K]): StageName[] { return this.pipe.pin(name, value); }
  unpin(name: StageName): StageName[] { return this.pipe.unpin(name); }
  /** Пропускает результат этапа через функцию (для лабораторий); null снимает обёртку. */
  wrap<K extends StageName>(name: K, fn: ((value: Outputs[K]) => Outputs[K]) | null): StageName[] { return this.pipe.wrap(name, fn); }

  /** Сбрасывает этап и всё, что от него зависит. */
  invalidate(name: StageName): StageName[] { return this.pipe.invalidate(name); }

  /** Счётчики по этапам: число расчётов, попаданий в кэш, время последнего расчёта, версия. */
  stats(): Record<StageName, StageStats> { return this.pipe.stats() as Record<StageName, StageStats>; }

  /** Считает всё, чего ещё нет, и отдаёт мир одним объектом. */
  world(): World {
    const o = this.pipe.options, c = this.pipe.context;
    const coast = this.get('coast'), ridges = this.get('ridges'), s = this.get('settlement');
    return {
      seed: c.seed, kind: c.kind, cols: c.cols, rows: c.rows, config: o.config, layers: o.layers,
      ridges, rivers: this.get('rivers'), streams: this.get('streams'), roads: s.roads, massifs: this.get('massifs'), placements: s.placements, patches: s.patches ?? [], ponds: s.ponds ?? [], realm: this.get('realm'),
      items: this.get('items'),
      noise: c.noise, shore: coast.shore, heightAt: this.get('height'),
      ridgeDistance: (x, z) => distToLines(ridges, x, z),
      gentle: coast.gentle, beach: coast.beach, islet: coast.islet,
      forestDensity: this.get('forestField').density,
    };
  }
}

/** Мир за один вызов. */
export function generate(opts: GenerateOptions): World {
  return new WorldBuilder(opts).world();
}
