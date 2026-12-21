// Что сделали против игрока за ход: напали, объявили войну, перехватили груз, дали морской бой, разграбили казну, разорвали союз.
// Кто это сделал — `foeOf`, им итог хода помечает строки «Против вас»; у чего есть место — предмет с флагом врага на карте (`hitsOf`, `drawHits`).
// Сухопутные бои на карте рисует `battleMarks.ts`. DOM нет.
import type { GameEvent, PowerId } from '@imp/rules';
import type { Battle } from '@imp/rules/modules/army';
import type { AllianceEnded, Declared } from '@imp/rules/modules/diplomacy';
import type { Battle as SeaBattle, Caught } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { seaZones } from '@imp/rules/board';
import { flagOf } from './battleMarks.ts';
import { seenOf } from './draft.ts';
import type { Point } from './forceOrders.ts';
import type { Party } from './party.ts';
import { CARGO, FIELD, WRECK, flagpole } from './mapThings.ts';
import { hiddenCells } from './unknown.ts';

/** Кто этим событием навредил игроку; своё дело, чужая ссора или потеря без врага — `null`. */
export function foeOf({ type, data }: GameEvent, me: PowerId): string | null {
  switch (type) {
    case 'army/battle': return (data as Battle).defender === me ? (data as Battle).attacker : null;
    case 'diplomacy/war': return (data as Declared).to === me ? (data as Declared).power : null;
    case 'diplomacy/allianceEnded': return (data as AllianceEnded).with === me ? (data as AllianceEnded).power : null;
    case 'navy/caught': return (data as Caught).power === me ? (data as Caught).hunter : null;
    case 'navy/battle': return (data as SeaBattle).found === me ? (data as SeaBattle).seeker : null;
    case 'stock/plundered': return (data as { from: string; power: string }).from === me ? (data as { power: string }).power : null;
    default: return null;
  }
}

/** Знак на карте: где, кто и что — война у столицы врага, перехват у порта, морской бой посреди зоны. */
export interface Hit {
  readonly at: Point;
  readonly foe: string;
  readonly kind: 'war' | 'caught' | 'sea';
}

export function hitsOf(party: Party): Hit[] {
  const { me, events } = party;
  const seen = seenOf(party);
  const { board } = seen;
  const hidden = hiddenCells(seen, me);
  const place = (event: GameEvent, foe: string): { kind: Hit['kind']; cell: number | undefined } | null => {
    if (event.type === 'diplomacy/war') return { kind: 'war', cell: capitalOf(seen.state.modules[POLITICS] as PoliticsState, foe) };
    if (event.type === 'navy/caught') return { kind: 'caught', cell: (event.data as Caught).port };
    if (event.type !== 'navy/battle') return null;
    const cells = seaZones(board).cells[(event.data as SeaBattle).zone - 1] ?? [];
    return { kind: 'sea', cell: cells[Math.floor(cells.length / 2)] };
  };
  const taken = new Set<number>();
  return events.flatMap((event) => {
    const foe = foeOf(event, me);
    const spot = foe && place(event, foe);
    if (!foe || !spot || spot.cell === undefined || hidden.has(spot.cell) || taken.has(spot.cell)) return [];
    taken.add(spot.cell);
    const { x, y } = board.cells[spot.cell]!;
    return [{ at: { x, y }, foe, kind: spot.kind }];
  });
}

/** Что случилось — предметом: костёр у города врага, обломки на воде, груз на волнах; над ними флаг врага. Стоит выше клетки — город и порт под ним видны. */
export function drawHits(hits: readonly Hit[], s: number, left: (x: number, y: number) => string | number): string {
  const things = { war: FIELD, sea: WRECK, caught: CARGO };
  return hits.map(({ at, foe, kind }) => `<g class="app-battle hit" transform="translate(${Number(left(at.x, at.y)) + s / 2} ${(at.y + (kind === 'sea' ? 0.6 : -0.15)) * s}) scale(${s / 40})">${things[kind]}${flagpole(flagOf(foe), 12.5, 1)}</g>`).join('');
}
