// Что другие модули видят у navy: корабли державы и сколько у неё трюмов.

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import { zoneCell, type Board, type CellId, type ProvinceId, type ZoneId } from '../../board/index.ts';
import { SHIPS, type Bundle, type Courage, type Good, type MissionKind, type ShipKind } from '../../content/index.ts';

/** Мощь флота (Щ24), его ход и число шагов между местами (Щ18): для тех, кто решает, куда плыть. */
export { might } from './fleets.ts';
export { speedOf } from './battle.ts';
export { stepsBetween } from './route.ts';

export const NAVY = 'navy';

/** Щ20: задание флота; держится, пока его не сменят, переход его снимает. */
export interface Mission {
  readonly kind: MissionKind;
  readonly courage: Courage;
  /** Блокада: клетка порта державы-врага. */
  readonly port?: CellId;
  /** Высадка: область у берега. */
  readonly to?: ProvinceId;
}

/** Где корабль: дома или в зоне моря. */
export type Place = 'home' | ZoneId;

/** Щ1: корабль либо дома, в порту столицы, либо в морской зоне. */
export interface Ship {
  /** `portugal-carrack-1`: имя не меняется, когда корабль переделан; вид — в поле `kind`. */
  readonly id: string;
  readonly owner: PowerId;
  readonly kind: ShipKind;
  /** Щ7: урон, от 0 до 99; на 100 корабля нет. */
  readonly damage: number;
  /** Щ10: очки за бои. */
  readonly points: number;
  /** Зона моря; у корабля дома поля нет. */
  readonly at?: ZoneId;
  /** Щ51: клетка зоны, куда флот послали; нет поля — первая клетка зоны. На правила не влияет. */
  readonly spot?: CellId;
  /** Задание; есть у каждого корабля в море (после перехода — стоянка), у корабля дома нет. */
  readonly mission?: Mission;
}

/** Где корабль. */
export const placeOf = (ship: DeepReadonly<Ship>): Place => ship.at ?? 'home';

/** Щ51: на какой клетке зоны показывают корабль в море. */
export const seaCell = (board: Board, { at, spot }: { readonly at: ZoneId; readonly spot?: CellId }): CellId => spot ?? zoneCell(board, at);

/** Корабли держав в порядке постройки. */
export interface NavyState {
  ships: Ship[];
}

/** Данные события navy/holds (фаза 0): сколько трюмов у державы в этот ход. */
export interface Holds {
  readonly power: PowerId;
  readonly holds: number;
}

/** Данные события navy/built: корабль построен и стоит дома (Щ4). */
export interface Built {
  readonly power: PowerId;
  readonly ship: string;
  readonly kind: ShipKind;
}

/** Данные события navy/sailed: корабли державы перешли (Щ18). */
export interface Sailed {
  readonly power: PowerId;
  readonly ships: readonly string[];
  readonly from: Place;
  readonly to: Place;
}

/** Урон корабля до обстрела или боя и после; 100 — потоплен. */
export interface Hit {
  readonly id: string;
  readonly owner: PowerId;
  readonly before: number;
  readonly after: number;
}

/** Данные события navy/evaded: флот ушёл от боя (Щ25): остался в зоне, но задания в этот ход не выполняет. */
export interface Evaded {
  readonly zone: ZoneId;
  readonly seeker: PowerId;
  readonly evader: PowerId;
  readonly ships: readonly string[];
  /** Залп вдогонку. В записях до 30.12.2026 его нет. */
  readonly hits?: readonly Hit[];
}

/** Данные события navy/battle: бой двух флотов в зоне (Щ23–Щ33); корабли — сначала искавшего, потом найденного. */
export interface Battle {
  readonly zone: ZoneId;
  readonly seeker: PowerId;
  readonly found: PowerId;
  readonly winner: PowerId;
  readonly rounds: number;
  readonly ships: readonly Hit[];
}

/** Данные события navy/raided: у чьего порта ловили груз, того суда попали под огонь и ответили (Щ40). Корабли — сначала охотника. */
export interface Raided {
  readonly hunter: PowerId;
  readonly power: PowerId;
  readonly port: CellId;
  readonly ships: readonly Hit[];
}

/** Данные события navy/caught: охотник поймал груз державы (Щ37–Щ39). */
export interface Caught {
  readonly hunter: PowerId;
  /** Чей груз: кто его вёз. */
  readonly power: PowerId;
  /** У какого порта: столица, если охотятся у неё, иначе порт отправления. */
  readonly port: CellId;
  readonly kind: 'transport' | 'trade';
  readonly goods: Bundle;
  /** Что из `goods` стало добычей; остальное потоплено. */
  readonly prize: Bundle;
}

/** Щ38: что в этот ход поймали из перевозки или торговли державы. Спрашивать после фазы `naval` модуля `navy`. */
export function caughtFrom(events: readonly GameEvent[], power: PowerId, kind: Caught['kind']): Bundle {
  const sum: Partial<Record<Good, number>> = {};
  for (const { type, data } of events) {
    if (type !== 'navy/caught' || (data as Caught).power !== power || (data as Caught).kind !== kind) continue;
    for (const [good, n] of Object.entries((data as Caught).goods) as [Good, number][]) sum[good] = (sum[good] ?? 0) + n;
  }
  return sum;
}

/** Корабль высадки: `held` — простоял у берега, `gone` — его флот проиграл бой или уклонился, `sunk` — потоплен. */
export interface LandingShip {
  readonly id: string;
  readonly holds: number;
  readonly fate: 'held' | 'gone' | 'sunk';
}

/** Данные события navy/landing: корабли, которые держали высадку с начала хода (Щ42), в порядке постройки. */
export interface Landing {
  readonly power: PowerId;
  readonly province: ProvinceId;
  /** Состоялась: хоть один корабль простоял (Щ46). */
  readonly landed: boolean;
  readonly ships: readonly LandingShip[];
}

/** Корабль державы держит высадку у этой области. */
export const holdsLanding = ({ owner, mission }: DeepReadonly<Ship>, power: PowerId, to: ProvinceId): boolean => owner === power && mission?.kind === 'landing' && mission.to === to;

/** Щ44: сколько полков держава может высадить в области: трюмы кораблей, которые уже держат там высадку. */
export const berthsAt = (state: DeepReadonly<NavyState>, power: PowerId, to: ProvinceId): number =>
  state.ships.filter((s) => holdsLanding(s, power, to)).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);

/** Чем кончилась высадка державы у этой области; null — её никто не держал. Спрашивать после фазы `naval`. */
export function landingIn(events: readonly GameEvent[], power: PowerId, to: ProvinceId): readonly LandingShip[] | null {
  const landing = events.filter((e) => e.type === 'navy/landing').map((e) => e.data as Landing).find((l) => l.power === power && l.province === to);
  return landing?.ships ?? null;
}

/** Данные события navy/medal: корабль получил медаль (Щ10). */
export interface Medal {
  readonly power: PowerId;
  readonly ship: string;
  readonly medals: number;
}

/** Данные события navy/disbanded: корабль распущен приказом `scrap` (Щ52). */
export interface Disbanded {
  readonly power: PowerId;
  readonly ship: string;
}

/** Данные события navy/refitted: корабль переделан и стал другого вида (Щ9). */
export interface Refitted {
  readonly power: PowerId;
  readonly ship: string;
  readonly from: ShipKind;
  readonly kind: ShipKind;
}

/** Данные события navy/fed: сколько еды съели корабли державы и сколько осталось голодными. */
export interface Fed {
  readonly power: PowerId;
  readonly eaten: Bundle;
  readonly hungry: number;
}

/** Данные события navy/lost: корабль погиб. */
export interface Lost {
  readonly power: PowerId;
  readonly ship: string;
  readonly reason: 'голод' | 'бой' | 'погоня' | 'перехват';
}

/** Щ6: сколько еды в этот ход уже съели корабли державы; полки едят остальное. Спрашивать после фазы `civilians` модуля `navy`. */
export function eatenBy(events: readonly GameEvent[], power: PowerId): Bundle {
  const fed = events.find((e) => e.type === 'navy/fed' && (e.data as Fed).power === power);
  return fed ? (fed.data as Fed).eaten : {};
}

/** Щ3: сколько крестьян в этот ход уже попросили корабли; полки берут остальных. Спрашивать после фазы 0 модуля `navy`. */
export const crewAsked = (events: readonly GameEvent[], power: PowerId): number =>
  events.filter((e) => e.type === 'industry/draft').map((e) => e.data as { claim: string; power: PowerId }).filter((d) => d.power === power && d.claim.startsWith(`${NAVY}:`)).length;

/** Щ12, Щ13: трюмы державы — сумма трюмов кораблей, которые дома; кому велено выйти в этот ход (`leaving`), уже не возят. */
export const holdsOf = (state: DeepReadonly<NavyState>, power: PowerId, leaving: ReadonlySet<string> = new Set()): number =>
  state.ships.filter((ship) => ship.owner === power && ship.at === undefined && !leaving.has(ship.id)).reduce((sum, ship) => sum + SHIPS[ship.kind].holds, 0);

/** Щ12: трюмы державы на этот ход; спрашивать после фазы 0. */
export function heldIn(events: readonly GameEvent[], power: PowerId): number {
  const held = events.find((e) => e.type === 'navy/holds' && (e.data as Holds).power === power);
  if (!held) throw new Error(`navy: трюмы ${power} в этом ходу ещё не посчитаны`);
  return (held.data as Holds).holds;
}
