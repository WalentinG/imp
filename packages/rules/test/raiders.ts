// Полки и флот держав на карте с Новым Светом (tribes.ts): для тестов захвата племён и колоний.
import { coastTouches, seaZones } from '../src/board/index.ts';
import type { RegimentKind } from '../src/content/index.ts';
import type { Game } from '../src/index.ts';
import { squads } from './fleets.ts';
import { arm, patch } from './helpers.ts';

export type Troop = [owner: string, kind: RegimentKind, province: number, n: number];
/** К полкам партии добавлены ещё: держава, вид, область, сколько. Имена — portugal-knights-1 и дальше по порядку. */
export function troops(game: Game, ...list: Troop[]): Game {
  const count: Record<string, number> = {};
  const more = list.flatMap(([owner, kind, province, n]) =>
    Array.from({ length: n }, () => ({ id: `${owner}-${kind}-${(count[owner + kind] = (count[owner + kind] ?? 0) + 1)}`, owner, kind, province, losses: 0, points: 0 })));
  return patch(game, 'army', { regiments: [...arm(game), ...more] });
}
export const names = (kind: string, n: number, power = 'portugal', from = 1): string[] => Array.from({ length: n }, (_, i) => `${power}-${kind}-${from + i}`);

const zoneOf = ({ board }: Game, province: number): number => seaZones(board).cells.map((_, i) => i + 1).find((z) => coastTouches(board, province, z))!;
/** Четыре каракки державы у берега каждой из областей держат высадку или стоят; других кораблей в партии нет. */
export const ashore = (game: Game, provinces: number | number[], kind = 'landing', owner = 'portugal'): Game =>
  squads(game, ...[provinces].flat().map((province) => ({ owner, kind: 'carrack' as const, n: 4, at: zoneOf(game, province), mission: kind === 'landing' ? { kind, to: province } : kind })));
