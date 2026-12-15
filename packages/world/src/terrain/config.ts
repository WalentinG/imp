/** Равнина: уровень, широкие формы, средние, мелкие. */
export interface ReliefConfig { base: number; broad: number; mid: number; micro: number }
export const RELIEF: ReliefConfig = { base: 0.3, broad: 0.36, mid: 0.1, micro: 0.03 };

/** Горы: размер накладок, их сдвиг от гребня, второй ряд, ширина и высота предгорий. */
export interface MountainsConfig {
  /** Какие накладки ставить: typed новые листы «тип × размер», classic четыре прежних массива. */
  sprites: 'typed' | 'classic';
  massifScale: number; massifOffset: number; secondRow: boolean; foothill: number; foothillH: number }
export const MOUNTAINS: MountainsConfig = { sprites: 'typed', massifScale: 0.6, massifOffset: 1.15, secondRow: false, foothill: 9, foothillH: 1.5 };

/** Спуск к воде: ширина от и до (зависит от пологости берега), высота зубцов скалистой кромки. */
export interface ShoreSlopeConfig { minW: number; maxW: number; crag: number }
export const SHORE_SLOPE: ShoreSlopeConfig = { minW: 0.3, maxW: 1.1, crag: 0.25 };

/** Формы рельефа из подъёма и речной эрозии (terrain/landform.ts). */
export interface LandformConfig {
  /** physical: рельеф считается по подъёму и эрозии; classic: прежние формулы на шуме. Сцены по чертежу включают physical в своих настройках, мир держав всегда classic. */
  model: 'physical' | 'classic';
  /** Узлов расчётной сетки на клетку. */
  res: number;
  /** Число шагов по времени и длина шага: рельеф должен успеть прийти к равновесию. */
  iterations: number;
  dt: number;
  /** Скорость подъёма на оси хребта и на равнине, ширина полосы подъёма в клетках. */
  upliftRidge: number;
  upliftPlain: number;
  ridgeWidth: number;
  /** Размываемость породы. */
  erodibility: number;
  /** Предельный уклон склона. */
  slopeMax: number;
  /** Проходов сглаживания склонов. */
  smooth: number;
  /** Высота самых высоких вершин в клетках; высота холмов мира без хребтов. */
  peak: number;
  hill: number;
}
export const LANDFORM: LandformConfig = { model: 'classic', res: 6, iterations: 60, dt: 0.5, upliftRidge: 1, upliftPlain: 0.09, ridgeWidth: 1.3, erodibility: 1, slopeMax: 1.6, smooth: 2, peak: 1.6, hill: 0.4 };
