// Перехват перевозки и торговли (Щ34–Щ41): кто охотится у чьих портов и сколько ловит. После встреч и боёв хода.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { portZone, type CellId, type ZoneId } from '../../board/index.ts';
import { PATROL_CATCH, SHIPS, VOLLEYS, cashed, type Good } from '../../content/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, capitalOf, ownerOf, playing, type PoliticsState } from '../politics/api.ts';
import { diceOf } from '../army/api.ts';
import { deposit } from '../stock/api.ts';
import { TECHNOLOGY, catchPercent, type TechnologyState } from '../technology/api.ts';
import { turnOrder } from '../trade/api.ts';
import type { Caught, Evaded, NavyState, Raided, Ship } from './api.ts';
import { shelling } from './clash.ts';
import { lotsOf, take, type Lot } from './prey.ts';

type Ships = readonly DeepReadonly<Ship>[];
type Tally = Partial<Record<Good, number>>;

/** Щ36: улов кораблей — сумма меньшего из огня и хода каждого; `percent` — прибавка науки, потом доля дозора. Вниз один раз. */
export const catchOf = (ships: Ships, percent = 100, patrol = false): number =>
  Math.floor((ships.reduce((sum, s) => sum + Math.min(SHIPS[s.kind].fire, SHIPS[s.kind].speed), 0) * percent * (patrol ? PATROL_CATCH : 100)) / 10_000);

/** Щ37: сколько поймает охотник из груза при этой охране. */
export const caughtOf = (cargo: number, mine: number, guard: number): number => (mine ? Math.min(mine, Math.floor((cargo * mine) / (mine + guard))) : 0);

/** Флот на охоте: корабли державы в зоне с одним заданием, смелость не важна. Улов и трюмы у него одни на весь ход. */
interface Hunter {
  readonly owner: PowerId;
  readonly zone: ZoneId;
  /** Порт блокады; null — дозор. */
  readonly port: CellId | null;
  readonly ships: ReadonlySet<string>;
  left: number;
  room: number;
}

/** Щ41: охотники по очереди Б3; уклонившиеся не ловят, а проигравшие уже дома. */
function hunters(ctx: PhaseCtx<NavyState>, ships: Ships, evaded: ReadonlySet<string>, queue: readonly PowerId[]): Hunter[] {
  const fleets = new Map<string, DeepReadonly<Ship>[]>();
  for (const ship of ships) {
    const { owner, at, mission } = ship;
    if (at === undefined || (mission?.kind !== 'patrol' && mission?.kind !== 'blockade') || evaded.has(ship.id)) continue;
    const key = [owner, at, mission.port ?? ''].join('|');
    fleets.set(key, [...(fleets.get(key) ?? []), ship]);
  }
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  return [...fleets.values()]
    .map((fleet): Hunter => {
      const { owner, at, mission } = fleet[0]!;
      const port = mission!.port ?? null;
      return { owner, zone: at!, port, ships: new Set(fleet.map((s) => s.id)), left: catchOf(fleet, catchPercent(science, owner), port === null), room: fleet.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0) };
    })
    .sort((x, y) => queue.indexOf(x.owner) - queue.indexOf(y.owner));
}

/** События одной охоты: по одному на порт и вид груза, и добыча — на склад охотника (Щ38). */
function report(hunter: PowerId, power: PowerId, at: CellId | null, taken: ReturnType<typeof take>): GameEvent[] {
  const groups = new Map<string, { kind: Lot['kind']; port: CellId; goods: Tally; prize: Tally }>();
  const booty: Tally = {};
  for (const { lot, prize } of taken) {
    const port = at ?? lot.port;
    const key = `${lot.kind}|${port}`;
    if (!groups.has(key)) groups.set(key, { kind: lot.kind, port, goods: {}, prize: {} });
    const group = groups.get(key)!;
    for (const tally of prize ? [group.goods, group.prize, booty] : [group.goods]) tally[lot.good] = (tally[lot.good] ?? 0) + 1;
  }
  const caught = [...groups.values()].map((group): GameEvent => ({ type: 'navy/caught', data: { hunter, power, ...group } satisfies Caught }));
  if (!Object.keys(booty).length) return caught;
  const { money, goods } = cashed(booty); // Й34: богатства — деньгами
  return [...caught, deposit(hunter, money ? { ...goods, money } : goods)];
}

/** `ships` — корабли после боёв, `home` — кто простоял весь ход дома: они охраняют груз (Щ37), и когда его ловят, сами под огнём (Щ40). */
export function intercept(ctx: PhaseCtx<NavyState>, start: readonly Ship[], home: Ships, fought: readonly GameEvent[]): { ships: Ship[]; events: GameEvent[] } {
  let ships = [...start];
  const politics = ctx.read<PoliticsState>(POLITICS);
  const diplomacy = ctx.read<DiplomacyState>(DIPLOMACY);
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  const queue = turnOrder(playing(ctx.board, ctx.settings, politics), ctx.turn);
  const evaded = new Set(fought.filter((e) => e.type === 'navy/evaded').flatMap((e) => (e.data as Evaded).ships));
  const hunt = hunters(ctx, ships, evaded, queue);
  const events: GameEvent[] = [];
  if (!hunt.length) return { ships, events };
  for (const power of queue) {
    const capital = capitalOf(politics, power);
    const lots = lotsOf(ctx.events, ctx.settings.powers, power, capital);
    const docked = new Set(home.filter((s) => s.owner === power).map((s) => s.id));
    const guard = catchOf(home.filter((s) => docked.has(s.id)), catchPercent(science, power));
    for (const hunter of hunt) {
      if (hunter.owner === power || !atWar(diplomacy, hunter.owner, power)) continue;
      if (hunter.port !== null && ownerOf(ctx.board, politics, hunter.port) !== power) continue;
      // Щ34: у столицы под угрозой всё, что едет по воде, у другого порта — только перевозка из него.
      const near = (port: CellId): boolean => (hunter.port === null ? portZone(ctx.board, port) === hunter.zone : hunter.port === port);
      const gate = near(capital);
      const prey = gate ? lots : lots.filter((l) => l.kind === 'transport' && near(l.port));
      const taken = take(prey, caughtOf(prey.reduce((sum, l) => sum + l.left, 0), hunter.left, guard), hunter.room);
      hunter.left -= taken.length;
      hunter.room -= taken.filter((t) => t.prize).length;
      events.push(...report(hunter.owner, power, gate ? capital : null, taken));
      const [hunting, carriers] = [ships.filter((s) => hunter.ships.has(s.id)), ships.filter((s) => docked.has(s.id))];
      if (!taken.length || !hunting.length || !carriers.length) continue;
      const raid = shelling(ships, hunting, carriers, hunter.port === null ? VOLLEYS.patrol : VOLLEYS.blockade, true, 'перехват', diceOf(ctx.rng).roll);
      ships = raid.ships;
      events.push({ type: 'navy/raided', data: { hunter: hunter.owner, power, port: hunter.port ?? capital, ships: raid.hits } satisfies Raided }, ...raid.lost);
    }
  }
  return { ships, events };
}
