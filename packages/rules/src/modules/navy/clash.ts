// Исход одного боя флотов (Щ10, Щ29–Щ33): урон, потопленные, победитель, очки и медали, отход проигравшего.

import { MEDALS, SHIPS } from '../../content/index.ts';
import type { GameEvent } from '../../core/index.ts';
import type { ZoneId } from '../../board/index.ts';
import { medalsOf } from '../army/api.ts';
import type { Battle, Hit, Lost, Medal, Ship } from './api.ts';
import type { Refuge } from './retreat.ts';
import { battle, volleys, type Combatant, type Roll } from './battle.ts';

const combatant = (s: Ship): Combatant => ({ id: s.id, kind: s.kind, damage: s.damage, medals: medalsOf(s.points) });

/** Доля корпусов, потерянная флотом в бою, дробью: потерянное и весь корпус. */
function toll(ships: readonly Ship[], after: ReadonlyMap<string, number>): { lost: number; hull: number } {
  return ships.reduce((sum, s) => ({ lost: sum.lost + SHIPS[s.kind].hull * (after.get(s.id)! - s.damage), hull: sum.hull + SHIPS[s.kind].hull }), { lost: 0, hull: 0 });
}

/**
 * Бой искавшего флота с найденным. Щ33: проиграл тот, чей флот потерял большую долю корпусов, при равенстве — искавший;
 * его уцелевшие корабли отходят туда, куда скажет `haven`, и встают на стоянку; некуда — домой. Щ10: очки и медали, если кто-то получил урон.
 */
export function clash(all: readonly Ship[], zone: ZoneId, seekers: readonly Ship[], found: readonly Ship[], haven: (loser: readonly Ship[]) => Refuge | null, roll?: Roll): { ships: Ship[]; events: GameEvent[]; fled: string[] } {
  const result = battle(seekers.map(combatant), found.map(combatant), roll);
  const after = new Map([...seekers.map((s, i) => [s.id, result.a[i]!] as const), ...found.map((s, i) => [s.id, result.b[i]!] as const)]);
  const [a, b] = [toll(seekers, after), toll(found, after)];
  const seekersLose = a.lost * b.hull >= b.lost * a.hull;
  const [winner, loser] = seekersLose ? [found, seekers] : [seekers, found];
  const bloody = [...after].some(([id, damage]) => damage > all.find((s) => s.id === id)!.damage);
  const events: GameEvent[] = [{ type: 'navy/battle', data: { zone, seeker: seekers[0]!.owner, found: found[0]!.owner, winner: winner[0]!.owner, rounds: result.rounds, ships: [...seekers, ...found].map((s) => ({ id: s.id, owner: s.owner, before: s.damage, after: after.get(s.id)! })) } satisfies Battle }];
  const retreat = new Set(loser.map((s) => s.id));
  const to = haven(loser);
  const won = new Set(winner.map((s) => s.id));
  const ships = all.flatMap((s): Ship[] => {
    if (!after.has(s.id)) return [s];
    const damage = after.get(s.id)!;
    if (damage >= 100) {
      events.push({ type: 'navy/lost', data: { power: s.owner, ship: s.id, reason: 'бой' } satisfies Lost });
      return [];
    }
    const points = s.points + (bloody ? (won.has(s.id) ? MEDALS.won : MEDALS.lost) : 0);
    if (medalsOf(points) > medalsOf(s.points)) events.push({ type: 'navy/medal', data: { power: s.owner, ship: s.id, medals: medalsOf(points) } satisfies Medal });
    const { at: _at, mission: _mission, spot: _spot, ...home } = s;
    return [retreat.has(s.id) ? { ...home, ...(to && { ...to, mission: { kind: 'anchor', courage: s.mission!.courage } }), damage, points } : { ...s, damage, points }];
  });
  return { ships, events, fled: ships.filter((s) => retreat.has(s.id)).map((s) => s.id) };
}

/** Щ25, Щ40: обстрел без боя: `n` залпов `hunters` по `prey`; `answer` — отвечают ли те. Никто не отступает, медалей нет. `hits` — урон всех, кто под огнём был. */
export function shelling(all: readonly Ship[], hunters: readonly Ship[], prey: readonly Ship[], n: number, answer: boolean, reason: Lost['reason'], roll?: Roll): { ships: Ship[]; hits: Hit[]; lost: GameEvent[] } {
  const result = volleys(hunters.map(combatant), prey.map(combatant), n, answer, roll);
  const after = new Map([...hunters.map((s, i) => [s.id, result.a[i]!] as const), ...prey.map((s, i) => [s.id, result.b[i]!] as const)]);
  const hits = [...(answer ? hunters : []), ...prey].map((s): Hit => ({ id: s.id, owner: s.owner, before: s.damage, after: after.get(s.id)! }));
  const lost = hits.filter((h) => h.after >= 100).map((h): GameEvent => ({ type: 'navy/lost', data: { power: h.owner, ship: h.id, reason } satisfies Lost }));
  return { ships: all.flatMap((s) => (!after.has(s.id) ? [s] : after.get(s.id)! >= 100 ? [] : [{ ...s, damage: after.get(s.id)! }])), hits, lost };
}
