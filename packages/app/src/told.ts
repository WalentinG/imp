// Что лист «Перед концом хода» уже говорил: упущенное, с которым игрок закончил ход, второй раз не говорится, пока не случится заново. DOM нет.
import type { IdleSpot } from './idleSpots.ts';

/** Совет или имя ждущего отряда → сколько простаивало, когда игрок закончил ход. */
export type Told = Readonly<Record<string, number>>;

/** О потерях напоминаем каждый ход; прочее — выбор игрока. */
const LOSSES: ReadonlySet<string> = new Set<IdleSpot['id']>(['threat', 'hungry', 'food', 'capital', 'debt']);

/** То, что можно потерять, а не просто простой. */
export const isLoss = (id: string): boolean => LOSSES.has(id);

/** Новое: потеря; то, о чём ещё не говорили; место в науке, если их стало больше, — открытие закончено. */
export const isNews = ({ id, count = 1 }: { readonly id: string; readonly count?: number }, told: Told): boolean =>
  LOSSES.has(id) || !(id in told) || (id === 'science' && count > told[id]!);

/** Память на следующий ход — всё, что простаивает сейчас, сказанное и нет: занялось делом — забыто, и новый простой снова виден. */
export const toldOf = (idle: readonly { readonly id: string; readonly count?: number }[]): Told =>
  Object.fromEntries(idle.filter(({ id }) => !LOSSES.has(id)).map(({ id, count = 1 }) => [id, count]));
