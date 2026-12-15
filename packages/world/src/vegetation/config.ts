/** Подлесок: попыток на 240 клеток для опушки (кусты, молодняк) и для мелочи на лугах (трава, пни, стволы). */
export interface UndergrowthConfig {
  edgeAttempts: number;
  clutter: number;
  /** Отступ мелочи от воды в клетках. */
  shoreMargin: number;
}
export const UNDERGROWTH: UndergrowthConfig = { edgeAttempts: 9000, clutter: 350, shoreMargin: 0.02 };
