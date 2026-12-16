// Земля на продажу (Й21–Й23): почём клетка чужой страны и куда вести купца. DOM здесь нет.
// Это подсказка карточки; можно ли купить, решает `check` приказа `buy`.
import type { Game, PowerId } from '@imp/rules';
import type { Cell } from '@imp/rules/board';
import { landPrice, type Good } from '@imp/rules/content';
import { lotOf } from '@imp/rules/modules/civilians';
import { POLITICS, hostOf, ownerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { civilians } from './cellInfo.ts';
import { hiddenCells } from './unknown.ts';

export interface Offer {
  readonly good: Good;
  readonly price: number;
}

/** Что и почём продаётся на клетке; null — не продаётся или игрок этого не знает: земля закрыта, руда не разведана. */
export function offerAt(seen: Game, me: PowerId, cell: Cell): Offer | null {
  const { board, state } = seen;
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = civilians(seen);
  if (!cell.terrain || hiddenCells(seen, me).has(cell.id) || lotOf(land, cell.id)) return null;
  const owner = ownerOf(board, politics, cell.id);
  if (owner === null || owner === me) return null;
  const host = hostOf(politics, owner);
  if (host !== me && state.settings.powers.includes(host)) return null;
  const good = (cell.terrain.needsSurvey ? land.surveys[me]?.[cell.id] : cell.terrain.resource) as Good | null | undefined;
  const price = good ? landPrice(good) : null;
  return good && price !== null ? { good, price } : null;
}
