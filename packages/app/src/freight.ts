// Вкладка «Перевозка»: груз по воде по портам, трюмы и что пропадёт — до хода (прогноз движка) и после (события хода).
// Перевозка в движке без кораблей на карте: здесь только порт, откуда, и столица, куда. DOM нет.
import type { Game, GameEvent, PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { GOODS, isRich, type Bundle, type Good } from '@imp/rules/content';
import { CIVILIANS, yieldOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, holdsOf, type Caught, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, minorsLeft, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { ways, waysIn, type Booking, type PortCargo, type Riches, type Shipment } from '@imp/rules/modules/transport';
import { forecast } from './haul.ts';
import { provinceName } from './places.ts';
import { powerName } from './words.ts';

export interface PortLoad {
  /** Имя области порта; у столицы — сама столица. */
  readonly name: string;
  readonly cell: { readonly x: number; readonly y: number };
  readonly goods: Bundle;
}
/** Почему пропало: нет пути, мал уровень перевозки, не хватило трюмов, перехватил враг; `other` — одно из первых трёх. */
export type Why = 'road' | 'level' | 'holds' | 'caught' | 'other';
export interface Lost {
  readonly why: Why;
  readonly goods: Bundle;
  /** Кто перехватил. */
  readonly by?: string;
}
export interface Freight {
  readonly holds: number;
  readonly used: number;
  readonly capital: string;
  readonly ports: readonly PortLoad[];
  /** Что приедет по суше: его видно мелко, у столицы. */
  readonly land: Bundle;
  readonly lost: readonly Lost[];
  /** Богатства Нового Света, ставшие деньгами (Й34). */
  readonly riches?: { readonly goods: Bundle; readonly money: number };
}

export const WHY: Readonly<Record<Why, string>> = {
  road: 'нет пути к столице или порту',
  level: 'мал уровень перевозки',
  holds: 'не хватило трюмов',
  caught: 'перехвачено',
  other: 'нет пути, мал уровень перевозки или не хватило трюмов',
};

type Tally = Partial<Record<Good, number>>;
const put = (t: Tally, good: Good, n: number): void => void (n > 0 && (t[good] = (t[good] ?? 0) + n));
const count = (b: Bundle): number => Object.values(b).reduce<number>((s, n) => s + (n ?? 0), 0);
const minus = (a: Bundle, b: Bundle): Tally => {
  const out: Tally = {};
  for (const good of GOODS) put(out, good, (a[good] ?? 0) - (b[good] ?? 0));
  return out;
};
const empty = (b: Bundle): boolean => count(b) === 0;
const addUp = (a: Tally, b: Tally): Tally => ({ ...a, ...Object.fromEntries(Object.entries(b).map(([g, n]) => [g, n! + (a[g as Good] ?? 0)])) });

function placeOf(seen: Game, me: PowerId, id: CellId): PortLoad['cell'] & { name: string } {
  const cell = seen.board.cells[id]!;
  const town = seen.board.towns.find((t) => t.cell === id);
  return { x: cell.x, y: cell.y, name: town ? provinceName(seen, me, town.province) : provinceName(seen, me, cell.province) };
}

/** Порты одной области — одной строкой: игрок различает их по области, а не по клетке. */
function portsOf(seen: Game, me: PowerId, cargo: readonly PortCargo[]): PortLoad[] {
  const byName = new Map<string, PortLoad>();
  for (const c of cargo.filter((c) => !empty(c.goods))) {
    const { name, x, y } = placeOf(seen, me, c.port);
    const was = byName.get(name);
    byName.set(name, { name, cell: was?.cell ?? { x, y }, goods: was ? addUp(was.goods as Tally, c.goods as Tally) : c.goods });
  }
  return [...byName.values()];
}

function capitalName(seen: Game, me: PowerId): string {
  const capital = capitalOf(seen.state.modules[POLITICS] as PoliticsState, me);
  return capital === undefined ? powerName(me) : placeOf(seen, me, capital).name;
}

/** П5, П6: `left` осталось в портах без трюма; прочее пропадающее — нет пути или мал уровень. */
function causes(seen: Game, me: PowerId, lost: Bundle, left: Bundle): Lost[] {
  const m = seen.state.modules;
  const land = m[CIVILIANS] as CiviliansState;
  const roads = ways(seen.board, m[POLITICS] as PoliticsState, land, m[TECHNOLOGY] as TechnologyState, me);
  const road: Tally = {};
  for (const [cell, link] of roads) {
    const made = yieldOf(seen.board, land, cell);
    if (!made) continue;
    const best = Math.max(link.land, link.water);
    if (!best) put(road, made.good, made.amount);
  }
  // Й32: богатства своей земли в чужой стране — до порта этой страны.
  if (Object.values(land.lots).includes(me))
    for (const country of minorsLeft(seen.state.settings, m[POLITICS] as PoliticsState))
      for (const [cell, way] of waysIn(seen.board, m[POLITICS] as PoliticsState, land, m[TECHNOLOGY] as TechnologyState, country)) {
        const made = land.lots[cell] === me && !way.water ? yieldOf(seen.board, land, cell) : null;
        if (made && isRich(made.good)) put(road, made.good, made.amount);
      }
  const stuck = minus(lost, left);
  const fit = (t: Tally): Tally => Object.fromEntries(Object.entries(t).map(([g, n]) => [g, Math.min(n!, stuck[g as Good] ?? 0)]).filter(([, n]) => n)) as Tally;
  const byRoad = fit(road);
  const out: Lost[] = [{ why: 'road', goods: byRoad }, { why: 'level', goods: minus(stuck, byRoad) }, { why: 'holds', goods: left }];
  return out.filter((l) => !empty(l.goods));
}

/** До хода: что повезут, если ход кончится сейчас. */
export function plannedFreight(seen: Game, me: PowerId, plan?: { readonly split: Bundle | null; readonly holds: number }): Freight {
  const { shipment, ports } = plan ? forecast(seen, me, plan.split, plan.holds) : forecast(seen, me);
  const holds = plan?.holds ?? holdsOf(seen.state.modules[NAVY] as NavyState, me);
  // Весь груз портов: трюмов хватило бы на всё.
  const left = minus(forecast(seen, me, null, Number.MAX_SAFE_INTEGER).shipment.byWater, shipment.byWater);
  return { holds, used: shipment.holdsUsed, capital: capitalName(seen, me), ports: portsOf(seen, me, ports), land: shipment.byLand, lost: causes(seen, me, shipment.lost, left) };
}

/** После хода: что отгрузили порты (`transport/booked`), что приехало, что перехватили и что пропало. Не было перевозки — null. */
export function shippedFreight(seen: Game, me: PowerId, events: readonly GameEvent[]): Freight | null {
  const mine = <T extends { power: PowerId }>(type: string): T[] => events.filter((e) => e.type === type && (e.data as T).power === me).map((e) => e.data as T);
  const booked = mine<Booking>('transport/booked')[0];
  const shipped = mine<Shipment>('transport/shipped')[0];
  const caught = mine<Caught>('navy/caught');
  const riches = mine<Riches>('transport/riches')[0];
  if (!booked && !shipped && !riches) return null;
  const lost: Lost[] = [
    ...caught.filter((c) => !empty(c.goods)).map((c): Lost => ({ why: 'caught', goods: c.goods, by: powerName(c.hunter) })),
    ...(shipped && !empty(shipped.lost) ? [{ why: 'other' as const, goods: shipped.lost }] : []),
  ];
  return {
    holds: Math.max(holdsOf(seen.state.modules[NAVY] as NavyState, me), booked?.holds ?? 0),
    used: booked?.holds ?? shipped?.holdsUsed ?? 0,
    capital: capitalName(seen, me),
    ports: portsOf(seen, me, booked?.ports ?? []),
    land: shipped?.byLand ?? {},
    lost,
    ...(riches ? { riches: { goods: riches.goods, money: riches.money } } : {}),
  };
}

/** Сколько всего пропадёт. */
export const lostCount = (f: Freight): number => f.lost.reduce((s, l) => s + count(l.goods), 0);
/** Сколько поедет водой. */
export const waterCount = (f: Freight): number => f.ports.reduce((s, p) => s + count(p.goods), 0);
