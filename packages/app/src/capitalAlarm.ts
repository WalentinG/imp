// Тревога в столице: одна правда на донесение и лист конца хода. DOM нет.
import { coastTouches } from '@imp/rules/board';
import type { ShipKind } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { diplomacy } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import { strongest } from './mapData.ts';
import type { Party } from './party.ts';

/** Вражеский флот у берега столицы, который высадку ещё не держит: напасть этим ходом он не может (Щ42). */
export interface Prowler {
  readonly foe: string;
  readonly ships: number;
  readonly kind: ShipKind;
}

/** Область столицы игрока; столицы нет — undefined. */
export function homeOf({ game, me }: Pick<Party, 'game' | 'me'>): number | undefined {
  return game.board.cells[capitalOf(game.state.modules[POLITICS] as PoliticsState, me)]?.province || undefined;
}

export function prowlers(party: Party): Prowler[] {
  const { me } = party;
  const home = homeOf(party);
  if (home === undefined) return [];
  const seen = seenOf(party);
  const fleets = new Map<string, Ship[]>();
  for (const ship of (seen.state.modules[NAVY] as NavyState).ships as Ship[]) {
    if (ship.at === undefined || ship.owner === me || !atWar(diplomacy(seen), me, ship.owner) || (ship.mission?.kind === 'landing' && ship.mission.to === home) || !coastTouches(seen.board, home, ship.at)) continue;
    fleets.set(ship.owner, [...(fleets.get(ship.owner) ?? []), ship]);
  }
  return [...fleets].map(([foe, ships]) => ({ foe, ships: ships.length, kind: strongest(ships)! })).sort((a, b) => b.ships - a.ships);
}
