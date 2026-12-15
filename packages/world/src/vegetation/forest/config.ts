/** Где растёт лес. Пара: [обычный мир, «как на референсе»]. */
export interface ForestDistributionConfig {
  /** Частота лесных областей (пара): меньше значит крупнее массивы. */
  regionFreq: [number, number];
  /** Пороги шума, между которыми область становится лесом. */
  regionTh: [number, number];
  /** Пороги шума полян: ниже первого поляна, выше второго сплошной лес. */
  clearing: [number, number];
  /** Общий множитель плотности. */
  density: number;
  /** Отступ леса от воды в клетках. На островках-скалах в море лес не растёт. */
  shoreMargin: number;
}
/** Из чего состоит лес. */
export interface ForestCompositionConfig {
  /** Сдвиг доли хвойных: меньше нуля значит больше лиственных. */
  coniferBias: number;
  /** Доля взрослых деревьев на опушке; в глубине леса она выше. */
  bigShare: number;
  /** Доля сухих деревьев. */
  dryShare: number;
  /** Пороги доли хвойных для групп: ниже первого лиственная, выше второго хвойная, между смешанная. */
  groupMix: [number, number];
}
/** Как расставляются деревья. */
export interface ForestPlacementConfig {
  /** Плотность, с которой вместо отдельных деревьев ставятся группы со сросшимися кронами. */
  groupAt: number;
  /** Наименьшая плотность, при которой ещё ставится отдельное дерево. */
  treeAt: number;
  /** Масштаб деревьев (пара). */
  treeScale: [number, number];
  /** Множитель разброса размеров: 0 все одного размера, 1 как задано в каталоге. */
  sizeVariety: number;
  /** Попыток поставить группу и дерево на 240 клеток. */
  groupAttempts: number;
  treeAttempts: number;
  /** Просвет между деревьями: наименьший (в густом лесу) и прибавка на опушке, в клетках. */
  spacing: [number, number];
  /** Группы: наименьшее расстояние между группами и радиус места, которое группа занимает, в клетках. */
  groupSpacing: [number, number];
}
/** Оттенок деревьев: затемнение в глубине, светлая кромка со стороны солнца, разброс оттенка. */
export interface ForestLightConfig { innerDark: number; sunEdge: number; tint: number }

/** Экологическая модель леса. */
export interface ForestEcoConfig {
  /** Размер деревьев относительно клетки карты. 0,45: взрослое дерево ростом с дом, как на картинке-цели. */
  scale: number;
  /** Попыток посадить дерево на 240 клеток. */
  attempts: number;
  /** Наименьшая плотность лесного поля, при которой растёт лес. */
  minDensity: number;
  /** Порог шума окон: ниже значит окон больше. */
  gapLevel: number;
  /** Сдвиг возраста древостоя: меньше нуля молодой лес, больше нуля старый. */
  ageShift: number;
  /** Доля подроста под пологом. */
  regeneration: number;
  /** Насколько кроны могут сходиться: доля суммы радиусов, ближе которой деревья не стоят. */
  overlap: number;
  /** Сколько света задерживает одна крона. */
  crownDensity: number;
  /** Разброс роста деревьев одного возраста: 0,4 значит от 0,8 до 1,2. */
  sizeVariety: number;
  /** Доля деревьев, которая остаётся после прореживания: 1 значит все. */
  keep: number;
}

export interface ForestConfig {
  /** Какая модель ставит деревья: eco экологическая (породы, возраст, конкуренция за свет), classic прежняя (по плотности). */
  model: 'eco' | 'classic';
  eco: ForestEcoConfig;
  distribution: ForestDistributionConfig;
  composition: ForestCompositionConfig;
  placement: ForestPlacementConfig;
  light: ForestLightConfig;
  /** Какой каталог деревьев использовать. */
  catalog: string;
}
export const FOREST: ForestConfig = {
  model: 'eco',
  eco: { scale: 0.45, attempts: 99000, minDensity: 0.1, gapLevel: 0.68, ageShift: 0, regeneration: 0.25, overlap: 0.74, crownDensity: 0.55, sizeVariety: 0.4, keep: 1 },
  distribution: { regionFreq: [0.17, 0.42], regionTh: [0.57, 0.69], clearing: [0.44, 0.58], density: 0.8, shoreMargin: 0.02 },
  composition: { coniferBias: -0.15, bigShare: 0.55, dryShare: 0.015, groupMix: [0.32, 0.62] },
  placement: { groupAt: 0.5, treeAt: 0.13, treeScale: [1, 1.3], sizeVariety: 1, groupAttempts: 5000, treeAttempts: 36000, spacing: [0.15, 0.55], groupSpacing: [0.5, 0.36] },
  light: { innerDark: 0.34, sunEdge: 0.3, tint: 0.035 },
  catalog: 'default',
};
