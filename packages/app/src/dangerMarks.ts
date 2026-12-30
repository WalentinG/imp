// Какие свои города враг может взять этим ходом. Ответ тот же, что на листе «Перед концом хода» (`threats.ts`), с приказами черновика. Как показать их на карте, автор выбирает. DOM нет.
import type { Point } from './forceOrders.ts';
import { fateWord, type Threat } from './threats.ts';

export interface Danger {
  readonly town: Point;
  /** «Не устоит», а не «может пасть». */
  readonly grave: boolean;
}

/** По городу на область; `danger` — ответ `threats`, самое опасное первым. Закрытого города нет. */
export const dangersOf = (danger: readonly Threat[]): Danger[] =>
  danger.filter((t, i) => t.falls && danger.findIndex((o) => o.province === t.province) === i)
    .flatMap((t) => (t.town ? [{ town: t.town, grave: fateWord(t) === 'Не устоит' }] : []));
