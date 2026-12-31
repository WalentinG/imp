// Десант у берегов игрока (Щ42, Щ53): чужие корабли, которые уже держат высадку у его области. Атаковать они могут в конце этого же хода. DOM нет.
import { shipCell, type PowerId } from '@imp/rules';
import { SHIPS, type ShipKind } from '@imp/rules/content';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { hostOf, type PoliticsState, POLITICS } from '@imp/rules/modules/politics';
import { seenOf } from './draft.ts';
import { draftMarks } from './draftMarks.ts';
import type { Chosen } from './atlas.ts';
import type { Point } from './forceOrders.ts';
import { strongest } from './mapData.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { powerName } from './words.ts';

export interface Landing {
  readonly foe: PowerId;
  readonly province: number;
  /** Своя область или область своей колонии. */
  readonly mine: boolean;
  /** Имя области. */
  readonly name: string;
  /** Где стоят корабли. */
  readonly at: Point;
  /** Город области, если он открыт. */
  readonly town: Point | undefined;
  readonly ships: number;
  /** Сильнейший корабль. */
  readonly kind: ShipKind;
  /** Сила флота: сумма огня кораблей, то же число, что на их плитках. */
  readonly fire: number;
  /** Сколько полков поместится (Щ44); сколько их будет, до атаки не знает никто. */
  readonly room: number;
}

/** Все чужие высадки, которые игрок видит; сперва у своих берегов, из них — сильнейшие. */
export function landings(party: Pick<Party, 'game' | 'me'>): Landing[] {
  const { me } = party;
  const seen = seenOf(party);
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const groups = new Map<string, Ship[]>();
  for (const s of (seen.state.modules[NAVY] as NavyState).ships as Ship[]) {
    if (s.owner === me || s.mission?.kind !== 'landing') continue;
    const key = `${s.owner}|${s.mission.to}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const berth = groups.size ? shipCell(seen, me) : null;
  return [...groups.values()].map((ships): Landing => {
    const [first] = ships as [Ship, ...Ship[]];
    const province = first.mission!.to!;
    const owner = politics.owners[province];
    const { x, y } = seen.board.cells[berth!(first)!]!;
    return {
      foe: first.owner,
      province,
      mine: owner !== undefined && (owner === me || hostOf(politics, owner) === me),
      name: provinceName(seen, me, province),
      at: { x, y },
      town: provinceCell(seen, me, province),
      ships: ships.length,
      kind: strongest(ships)!,
      fire: ships.reduce((sum, s) => sum + SHIPS[s.kind].fire, 0),
      room: ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0),
    };
  }).sort((a, b) => Number(b.mine) - Number(a.mine) || b.room - a.room || b.fire - a.fire);
}

/** Свои высадки: где корабли держат её или встанут по приказу этого хода. */
export function ownLandings({ game, me, draft }: Pick<Party, 'game' | 'me' | 'draft'>): Chosen[] {
  const seen = seenOf({ game, me });
  const marks = draftMarks(seen, me, draft).filter(({ key }) => key === 'ships');
  const ordered = new Set(marks.flatMap(({ names }) => names));
  const berth = shipCell(seen, me);
  const held = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me && s.mission?.kind === 'landing' && !ordered.has(s.id)).map((s) => seen.board.cells[berth(s)!]!);
  const spots = [...held, ...marks.filter(({ sign }) => sign === 'landing').map(({ to }) => to)];
  return [...new Map(spots.map(({ x, y }) => [`${x},${y}`, { x, y, owner: me, kind: 'fleet' }])).values()];
}

/** «Испания · кораблей: 3, огонь 6 · полков: до 6». */
export const landingForce = ({ foe, ships, fire, room }: Landing): string => `${powerName(foe)} · кораблей: ${ships}, огонь ${fire} · полков: до ${room}`;
