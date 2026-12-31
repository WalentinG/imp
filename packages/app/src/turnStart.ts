// Начало хода, по порядку: предложения держав (о мире и союзе уже спросили до боёв, `truce.ts`), итог хода, «Ведомости» (если есть о чём писать), донесения об угрозе (если могут напасть); потом карта смотрит на область, где был бой (сперва — где напали на игрока).
// Из итога ушли по строке — газета и угрозы всё равно выходят, а строка ведёт на место после них.
import type { BattleFront } from './battleFront.ts';
import { endingOf } from './ending.ts';
import { gazetteOf } from './gazette.ts';
import { gazetteView } from './gazetteView.ts';
import { offersAfter } from './offers.ts';
import { offerScreen } from './offerScreen.ts';
import type { Party } from './party.ts';
import type { ReportScreen } from './reportScreen.ts';
import { threatView } from './threatView.ts';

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
  const warn = (go: () => void): void => {
    const threat = threatView(now, ({ x, y }) => look(x, y), go);
    if (threat) append(threat);
    else go();
  };
  const review = (): void => result.open(now, (go = land) => (news ? append(gazetteView(news, () => warn(go))) : warn(go)));
  const offers = offerScreen(now, offersAfter(now), (next) => (now = draft(next)), review);
  if (offers) append(offers);
  else review();
}
