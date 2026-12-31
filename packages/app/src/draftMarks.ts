// Приказы черновика на карте: кто где встанет, что начнёт строить, каким значком. Партию они не меняют. DOM здесь нет.
import { shipCell, type Game, type Order, type PowerId } from '@imp/rules';
import { borders, cellAt } from '@imp/rules/board';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState, type Unit } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import type { Draft } from './draft.ts';
import type { Key, Point } from './forceOrders.ts';
import { strongest, strongestRegiment, type MapArmy, type MapFleet, type Snapshot } from './mapData.ts';
import { provinceCell } from './places.ts';
import { hiddenCells } from './unknown.ts';
import { specOf } from './unitOrders.ts';

export interface Mark {
  /** Где отряд, полки или корабли стоят сейчас. */
  readonly from: Point;
  /** Где встанут по приказу: там их и рисует карта. */
  readonly to: Point;
  /** Имя приказа: по нему карта берёт значок. */
  readonly sign: string;
  readonly key: 'unit' | Key;
  readonly names: readonly string[];
  /** Куда нацелен приказ, если отряд туда не идёт: берег высадки. */
  readonly goal?: Point;
  /** Полки плывут: области цели и старого места не граничат. */
  readonly sea?: boolean;
  /** Дальний конец участка дороги: инженер встаёт туда (Г20а). */
  readonly road?: Point;
  /** Стройка на клетке `to`: вид, как в снимке движка, и срок. */
  readonly work?: { readonly kind: string; readonly turns: number };
  /** Чья фигура и какая (вид отряда, `army`, `fleet`): по ней карта находит, где она нарисована, и ставит значок у её ног. */
  readonly who?: { readonly owner: string; readonly kind: string };
}

/** Стройки на клетке: приказ → вид стройки в снимке. */
const WORKS: Readonly<Record<string, string>> = { improve: 'level', town: 'town', port: 'port', fort: 'fort', rail: 'rail', prospect: 'prospect' };

/** Стоянка, дозор и высадка — один приказ движка, но значки у них разные. */
const signOfForces = (order: Order): string => (order.order !== 'mission' ? order.order : order.kind === 'landing' || order.kind === 'blockade' ? String(order.kind) : order.kind === 'patrol' ? 'ship:battle' : 'anchor');

export function draftMarks(seen: Game, me: PowerId, draft: Draft): Mark[] {
  const { board, state } = seen;
  const { units } = state.modules[CIVILIANS] as CiviliansState;
  const hidden = hiddenCells(seen, me);
  const point = (id: number | null | undefined): Point | null => (id == null ? null : { x: board.cells[id]!.x, y: board.cells[id]!.y });
  const home = (): Point | null => point(capitalOf(state.modules[POLITICS] as PoliticsState, me));
  const town = (province: number): Point | null => provinceCell(seen, me, province) ?? point(board.provinces.get(province)?.cells.find((id) => !hidden.has(id)));

  const ofUnit = (order: Order, unit: Unit): Mark => {
    const from = point(unit.cell)!;
    const aim = typeof order.x === 'number' && typeof order.y === 'number' ? { x: order.x, y: order.y } : from;
    const mark = { from, to: aim, sign: order.order, key: 'unit' as const, names: [unit.id], who: { owner: me, kind: unit.kind } };
    const kind = WORKS[order.order];
    const work = kind && { kind, turns: specOf(seen, order)?.turns ?? 1 };
    // Г20а, Ж5: инженер и путеец встают на дальний конец участка — это и есть `to`.
    return { ...mark, ...(order.order === 'road' && { road: aim }), ...(work && { work }) };
  };
  /** Один приказ полкам или кораблям из разных мест — отметка на каждое место. */
  const ofForces = <T extends { id: string }>(order: Order, key: Key, all: readonly T[], from: (item: T) => Point | null, to: (item: T) => Point | null, goal?: Point | null): Mark[] => {
    const places = new Map<string, Mark>();
    for (const item of all.filter(({ id }) => (order[key] as string[]).includes(id))) {
      const [a, b] = [from(item), to(item)];
      if (!a || !b) continue;
      const names = places.get(`${a.x},${a.y}`)?.names ?? [];
      places.set(`${a.x},${a.y}`, { from: a, to: b, sign: signOfForces(order), key, names: [...names, item.id], who: { owner: me, kind: key === 'ships' ? 'fleet' : 'army' }, ...(goal && { goal }) });
    }
    return [...places.values()];
  };
  return draft.flatMap((order): Mark[] => {
    if (order.unit) {
      // Побудка — не приказ: отряд стоит, где стоял, и ждёт.
      if (order.order === 'wake') return [];
      const unit = units.find((u) => u.id === order.unit);
      return unit ? [ofUnit(order, unit)] : [];
    }
    if (Array.isArray(order.regiments)) {
      const to = Number(order.to);
      const marks = ofForces(order, 'regiments', (state.modules[ARMY] as ArmyState).regiments, (r) => town(r.province), () => town(to));
      return order.order !== 'attack' ? marks : marks.map((m) => (borders(board, cellAt(board, m.from.x, m.from.y)!.province!, to) ? m : { ...m, sea: true }));
    }
    // Сменили только смелость: корабли ждут, где стояли.
    if (order.stance === true) return [];
    // Распускаемые до конца хода стоят со всеми.
    if (order.order === 'scrap') return [];
    if (Array.isArray(order.ships)) {
      const berth = shipCell(seen, me);
      const at = (ship: Ship): Point | null => point(berth(ship)) ?? home();
      const { to } = order;
      // Щ53: с новым заданием корабль сразу там, где встанет: на высадку — у берега цели.
      const kept = (ship: Ship): Point | null => at(order.order === 'mission' ? { ...ship, mission: { kind: order.kind, courage: 'normal', ...(typeof to === 'number' && { to }) } as Ship['mission'] & object } : ship);
      const sea = Array.isArray(to) ? { x: Number(to[0]), y: Number(to[1]) } : null;
      return ofForces(order, 'ships', (state.modules[NAVY] as NavyState).ships, at, (s) => sea ?? (to === 'home' ? home() : kept(s)), typeof to === 'number' ? town(to) : null);
    }
    return [];
  });
}

/** Снимок державы с отметкой, кому приказ уже отдан, и стройками черновика. */
export interface DraftBoard {
  readonly plans: {
    readonly roads: readonly (readonly [number, number, number, number])[];
    readonly works: readonly { readonly x: number; readonly y: number; readonly kind: string; readonly turns: number }[];
  };
}

/** Снимок, каким его показывает карта: отряды с приказом — на новом месте и чуть меньше, остальное прежнее. */
export function draftBoard<T extends Snapshot>(board: T, seen: Game, me: PowerId, marks: readonly Mark[]): T & DraftBoard {
  const same = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
  const units = [...board.units];
  const groups: { regiments: MapArmy[]; ships: MapFleet[] } = { regiments: [...board.armies], ships: [...board.fleets] };
  const { ships } = seen.state.modules[NAVY] as NavyState;
  const { regiments } = seen.state.modules[ARMY] as ArmyState;
  const ordered = new Set(marks.flatMap(({ names }) => names));
  for (const { key, names, from, to } of marks) {
    const moved = { ...to, owner: me, ordered: true };
    if (key === 'unit') {
      const { kind } = (seen.state.modules[CIVILIANS] as CiviliansState).units.find((u) => u.id === names[0])!;
      const old = units.findIndex((u) => same(u, from) && u.owner === me && u.kind === kind && !('ordered' in u));
      if (old >= 0) units.splice(old, 1, { ...moved, kind });
      continue;
    }
    const list: (MapArmy | MapFleet)[] = groups[key];
    const old = list.findIndex((g) => same(g, from) && g.owner === me && !('ordered' in g));
    if (old < 0) continue;
    const was = list[old]!;
    const left = was.size - names.length;
    // Картинка войска — его сильнейший: после раздела у каждой части свой.
    if (key === 'regiments') {
      const province = regiments.find(({ id }) => id === names[0])?.province;
      const kind = (part: typeof regiments) => (was.kind ? { kind: strongestRegiment(part) } : {});
      const stay = regiments.filter((r) => r.owner === me && r.province === province && !ordered.has(r.id));
      list.splice(old, 1, ...(left > 0 ? [{ ...was, ...kind(stay), size: left } as MapArmy] : []), { ...moved, ...kind(regiments.filter(({ id }) => names.includes(id))), size: names.length } as MapArmy);
      continue;
    }
    const zone = ships.find(({ id }) => id === names[0])?.at;
    const ship = (part: readonly (typeof ships)[number][]) => (was.kind ? { kind: strongest(part) } : {});
    const stay = ships.filter((s) => s.owner === me && s.at === zone && !ordered.has(s.id));
    list.splice(old, 1, ...(left > 0 ? [{ ...was, ...ship(stay), size: left }] : []), { ...moved, ...ship(ships.filter(({ id }) => names.includes(id))), size: names.length });
  }
  return {
    ...board,
    units,
    armies: groups.regiments,
    fleets: groups.ships,
    plans: {
      roads: marks.flatMap(({ from, road }) => (road ? [[from.x, from.y, road.x, road.y] as const] : [])),
      works: marks.flatMap(({ to, work }) => (work ? [{ ...to, ...work }] : [])),
    },
  };
}
