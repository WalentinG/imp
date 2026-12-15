/** Форма суши и характер берега. Пары: [обычный мир, «как на референсе»]. */
export interface GeographyConfig {
  /** Изрезанность кромки берега. */
  rough: number;
  /** Сдвиг порога пологого берега (пара): больше значит больше скал. */
  rockBias: [number, number];
  /** Пороги шума, между которыми появляется пляж. */
  beach: [number, number];
}
export const GEOGRAPHY: GeographyConfig = { rough: 0.42, rockBias: [0, 0.06], beach: [0.56, 0.7] };
