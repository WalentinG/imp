// Счёт турнира: доля побед, её разброс по номерам партий и приёмка нового бота (Ъ34–Ъ37, Ъ39).
import type { MapName } from './maps.ts';
import type { Match } from './match.ts';

export interface Share {
  /** Доля от 0 до 1 и границы 95-процентного интервала; NaN — считать не по чему. */
  readonly share: number;
  readonly low: number;
  readonly high: number;
}

/** Квантиль Стьюдента для 95%: разложение вокруг нормального, от четырёх степеней свободы ошибка меньше сотой. */
const quantile = (freedom: number): number => {
  const z = 1.959964;
  return z + (z ** 3 + z) / (4 * freedom) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * freedom ** 2) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * freedom ** 3);
};

/** Ъ35: доля `hits` среди `of`; разброс — между номерами партий, а не между партиями: раздачи одного номера похожи. */
export function shareOf(numbers: readonly { readonly hits: number; readonly of: number }[]): Share {
  const sum = (f: (n: (typeof numbers)[number]) => number): number => numbers.reduce((total, n) => total + f(n), 0);
  const all = sum((n) => n.of);
  const k = numbers.length;
  if (!all) return { share: NaN, low: NaN, high: NaN };
  const share = sum((n) => n.hits) / all;
  if (k < 2) return { share, low: 0, high: 1 };
  const spread = quantile(k - 1) * (Math.sqrt((k / (k - 1)) * sum((n) => (n.hits - share * n.of) ** 2)) / all);
  return { share, low: Math.max(0, share - spread), high: Math.min(1, share + spread) };
}

/** Ъ34: доля побед нового среди партий, где победа была. */
export const shareIn = (matches: readonly Match[]): Share => shareOf(matches.map(({ won, lost }) => ({ hits: won, of: won + lost })));

/** Ъ35: столько побед нужно в сумме и столько — на каждой карте (Ъ36). */
const ENOUGH = 0.55;
const EVEN = 0.5;
const FLOOR = 0.45;

/** Ъ35, Ъ36: обыграл ли новый бот соперника — по сумме карт, и ни на одной не провалился. Нужны все карты `maps`. */
export function beats(matches: readonly Match[], maps: readonly MapName[]): boolean {
  const { share, low } = shareIn(matches);
  return share >= ENOUGH && low > EVEN && maps.every((map) => shareIn(matches.filter((m) => m.map === map)).share >= FLOOR);
}

/** Ъ37: новый принят, если обыграл и прежнюю версию, и первую. */
export const accepted = (rivals: Readonly<Record<'previous' | 'first', readonly Match[]>>, maps: readonly MapName[]): boolean => beats(rivals.previous, maps) && beats(rivals.first, maps);

export const percent = (x: number): string => (Number.isNaN(x) ? '—' : `${(100 * x).toFixed(1).replace('.', ',')}%`);

/** Ъ39: строка таблицы заметок — версия, что изменено, доли побед по картам и по сумме. */
export const row = (version: string, change: string, matches: readonly Match[], maps: readonly MapName[]): string => {
  const shares = [...maps.map((map) => shareIn(matches.filter((m) => m.map === map))), shareIn(matches)];
  return `| ${[version, change, ...shares.map(({ share }) => percent(share))].join(' | ')} |`;
};
