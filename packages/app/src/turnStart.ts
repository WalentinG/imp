// Начало хода, по порядку: предложения держав, итог хода, «Ведомости» (если есть о чём писать); потом карта смотрит на область, где был бой (сперва — где напали на игрока).
// Из итога ушли по строке — газета всё равно выходит, а строка ведёт на место после неё.
import type { BattleFront } from './battleFront.ts';
import { endingOf } from './ending.ts';
import { gazetteOf } from './gazette.ts';
import { gazetteView } from './gazetteView.ts';
import { offerScreen } from './offerScreen.ts';
import type { Party } from './party.ts';
import type { ReportScreen } from './reportScreen.ts';

export interface TurnStart {
  readonly front: BattleFront;
  readonly result: ReportScreen;
  look(x: number, y: number): void;
  /** Записать черновик и вернуть партию с ним; экран перерисуется. */
  draft(next: Party['draft']): Party;
  append(node: HTMLElement): void;
}

export function turnStart(party: Party, { front, result, look, draft, append }: TurnStart): void {
  let now = party;
  const land = (): void => {
    const spot = front.first(now);
    if (spot) look(spot.x, spot.y);
  };
  // Партия кончилась: сразу итог.
  if (endingOf(party)) return result.open(party);
  const news = gazetteOf(party);
  const review = (): void => result.open(now, (go = land) => (news ? append(gazetteView(news, go)) : go()));
  const offers = offerScreen(now, (next) => (now = draft(next)), review);
  if (offers) append(offers);
  else review();
}
