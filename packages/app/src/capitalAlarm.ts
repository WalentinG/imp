// Тревога в столице: одна правда на донесение, лист конца хода и сигнальный огонь на карте. DOM нет.
import { coastTouches } from '@imp/rules/board';
import type { ShipKind } from '@imp/rules/content';
import { atWar } from '@imp/rules/modules/diplomacy';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { diplomacy } from './countryOrders.ts';
import { seenOf } from './draft.ts';
import type { Point } from './forceOrders.ts';
import { strongest } from './mapData.ts';
import type { Party } from './party.ts';
import { threats, type Threat } from './threats.ts';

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

export interface Alarm {
  readonly at: Point;
  /** Могут взять уже этим ходом. */
  readonly grave: boolean;
}

/** Столицу могут взять или у её берега вражеский флот; спокойно — null. `danger` — ответ `threats`, если он уже посчитан. */
export function alarmOf(party: Party, danger: readonly Threat[] = threats(party)): Alarm | null {
  const home = homeOf(party);
  const grave = danger.some((t) => t.province === home && t.falls);
  if (home === undefined || !(grave || prowlers(party).length)) return null;
  const { x, y } = party.game.board.cells[capitalOf(party.game.state.modules[POLITICS] as PoliticsState, party.me)]!;
  return { at: { x, y }, grave };
}
