/** Береговые скалы: размер скальных участков (частота шума), их доля (порог), попыток на 240 клеток. */
export interface CoastRocksConfig {
  clusterFreq: number;
  clusterTh: number;
  attempts: number;
  /** Масштаб скал; без него берётся масштаб деревьев. */
  scale?: number;
  /** Наименьшее расстояние между скалами на суше и в воде, в клетках. */
  spacing?: [number, number];
  /** Разброс размера скал (по умолчанию 0,4). */
  sizeVariety?: number;
  /** Доля берега совсем без камней: длинные чистые участки (по умолчанию 0). */
  gaps?: number;
}
export const COAST_ROCKS: CoastRocksConfig = { clusterFreq: 0.55, clusterTh: 0.5, attempts: 5000 };
