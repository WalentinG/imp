// Что враг может взять этим ходом: у города горит сигнальный огонь — большой, если почти наверняка падёт. Ответ тот же, что на листе «Перед концом хода» (`threats.ts`), с приказами черновика: послал полки — огонь погас. DOM нет.
import type { Point } from './forceOrders.ts';
import { BEACON } from './mapThings.ts';
import { fateWord, type Threat } from './threats.ts';

export interface Danger {
  readonly town: Point;
  /** «Не устоит», а не «может пасть». */
  readonly grave: boolean;
}

/** По огню на область; `danger` — ответ `threats`, самое опасное первым. Город закрыт — огня нет. */
export const dangersOf = (danger: readonly Threat[]): Danger[] =>
  danger.filter((t, i) => t.falls && danger.findIndex((o) => o.province === t.province) === i)
    .flatMap((t) => (t.town ? [{ town: t.town, grave: fateWord(t) === 'Не устоит' }] : []));

/** `thing` ставит предмет на клетку. */
export const drawDangers = (dangers: readonly Danger[], thing: (what: string, at: Point, name: string, size: number) => string): string =>
  dangers.map(({ town, grave }) => thing(BEACON, { x: town.x - 1, y: town.y }, 'app-beacon', grave ? 1 : 0.75)).join('');
