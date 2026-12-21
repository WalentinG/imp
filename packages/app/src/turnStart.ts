// Начало хода после итога: карта смотрит на область, где был бой (сперва — где напали на игрока), и всплывают предложения держав.
import type { BattleFront } from './battleFront.ts';
import { offerWindow } from './offerWindow.ts';
import type { Party } from './party.ts';

export interface TurnStart {
  readonly front: BattleFront;
  look(x: number, y: number): void;
  /** Записать черновик и вернуть партию с ним; экран перерисуется. */
  draft(next: Party['draft']): Party;
  append(node: HTMLElement): void;
}

export function turnStart(party: Party, { front, look, draft, append }: TurnStart): void {
  const spot = front.first(party);
  if (spot) look(spot.at.x, spot.at.y);
  const offers = offerWindow(party, draft);
  if (offers) append(offers);
}
