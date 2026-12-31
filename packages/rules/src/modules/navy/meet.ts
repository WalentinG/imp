// Встречи флотов в зонах (Щ19, Щ23–Щ26): кто кого ищет, кто хочет боя, кто уклоняется. Сам бой — clash.ts.

import { ESCAPE, SHIPS, VOLLEYS } from '../../content/index.ts';
import type { DeepReadonly, GameEvent } from '../../core/index.ts';
import type { ZoneId } from '../../board/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, playing, type PoliticsState } from '../politics/api.ts';
import { diceOf } from '../army/api.ts';
import { turnOrder } from '../trade/api.ts';
import type { Evaded, NavyState, Ship } from './api.ts';
import { speedOf } from './battle.ts';
import { clash, shelling } from './clash.ts';
import { refuge } from './retreat.ts';
import { fleetsIn, might, wantsBattle, type Fleet } from './fleets.ts';

type Ships = readonly DeepReadonly<Ship>[];

/** Щ23: кого из чужого флота ищет этот флот. Дозор — всех, блокада — тех, кто вышел из порта столицы или вошёл в него; флот с высадкой ищут все. */
function sought(seeker: Fleet, target: Fleet, passed: ReadonlySet<string>, politics: DeepReadonly<PoliticsState>): Ships {
  if (target.mission.kind === 'landing' || seeker.mission.kind === 'patrol') return target.ships;
  const gate = seeker.mission.kind === 'blockade' && seeker.mission.port === politics.capitals[target.owner];
  return gate ? target.ships.filter((s) => passed.has(s.id)) : [];
}

/** Щ25: шанс уйти: ход помогает, перевес врага мешает. */
export const escapeChance = (faster: number, hunters: number, prey: number): number =>
  Math.min(ESCAPE.most, Math.max(ESCAPE.least, ESCAPE.base + ESCAPE.step * faster - ESCAPE.step * (Math.max(1, Math.floor(hunters / Math.max(1, prey))) - 1)));

/**
 * Щ26: зоны идут по порядку номеров; внутри зоны первым ищет более быстрый флот, при равенстве — по очереди Б3.
 * Два флота встречаются раз в ход, урон прежних боёв хода остаётся. Щ24, Щ25: бой бывает, если его хочет искавший
 * (флот с высадкой атакуют при любой смелости); тот, кто боя не хочет и быстрее, пробует уйти: вышло — под залпом вдогонку, нет — бой.
 * Щ33: отошедшие (`fled`) в этот ход больше ни с кем не встречаются.
 */
export function meetings(ctx: PhaseCtx<NavyState>, start: readonly Ship[], passed: ReadonlySet<string>): { ships: Ship[]; events: GameEvent[]; fled: ReadonlySet<string> } {
  const politics = ctx.read<PoliticsState>(POLITICS);
  const diplomacy = ctx.read<DiplomacyState>(DIPLOMACY);
  const queue = turnOrder(playing(ctx.board, ctx.settings, politics), ctx.turn);
  const place = (power: string): number => queue.indexOf(power);
  let ships = [...start];
  const fled = new Set<string>();
  const fleets = (zone: ZoneId): Fleet[] => fleetsIn(ships.filter((s) => !fled.has(s.id)), zone);
  const events: GameEvent[] = [];
  for (const zone of [...new Set(start.flatMap((s) => (s.at === undefined ? [] : [s.at])))].sort((x, y) => x - y)) {
    const met = new Set<string>();
    const order = fleets(zone).sort((x, y) => speedOf(y.ships) - speedOf(x.ships) || place(x.owner) - place(y.owner));
    for (const { key } of order) {
      for (;;) {
        const here = fleets(zone);
        const seeker = here.find((f) => f.key === key);
        const target = seeker && here.filter((f) => f.owner !== seeker.owner && atWar(diplomacy, seeker.owner, f.owner) && !met.has([key, f.key].sort().join('~')) && sought(seeker, f, passed, politics).length).sort((x, y) => place(x.owner) - place(y.owner))[0];
        if (!seeker || !target) break;
        met.add([key, target.key].sort().join('~'));
        const found = sought(seeker, target, passed, politics);
        const [mine, theirs] = [might(seeker.ships), might(found)];
        if (target.mission.kind !== 'landing' && !wantsBattle(seeker.mission.courage, mine, theirs)) continue;
        const { roll } = diceOf(ctx.rng); // Щ31
        const faster = speedOf(found) - speedOf(seeker.ships);
        if (!wantsBattle(target.mission.courage, theirs, mine) && faster > 0 && ctx.rng.int(100) < escapeChance(faster, mine, theirs)) {
          const chase = shelling(ships, seeker.ships as Ship[], found as Ship[], VOLLEYS.chase, false, 'погоня', roll);
          ships = chase.ships;
          events.push({ type: 'navy/evaded', data: { zone, seeker: seeker.owner, evader: target.owner, ships: found.map((s) => s.id), hits: chase.hits } satisfies Evaded }, ...chase.lost);
          continue;
        }
        const result = clash(ships, zone, seeker.ships as Ship[], found as Ship[], ([first]) => refuge(ctx.board, politics, diplomacy, ships, first!.owner, { at: zone, ...(first!.spot !== undefined && { spot: first!.spot }) }), roll);
        ships = result.ships;
        result.fled.forEach((id) => fled.add(id));
        events.push(...result.events);
      }
    }
  }
  return { ships, events, fled };
}
