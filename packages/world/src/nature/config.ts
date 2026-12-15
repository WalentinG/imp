/** Камни: попыток на 240 клеток для скальных выходов в предгорьях и для валунов и камыша у рек. */
export interface RocksConfig { outcropAttempts: number; riverAttempts: number }
export const ROCKS: RocksConfig = { outcropAttempts: 700, riverAttempts: 1400 };
