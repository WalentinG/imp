// Строки «Книги»: свои полки по областям, корабли по местам, гражданские отряды — и приказы, что даёт сама книга:
// `upgrade` (Ш12), `refit` (Щ9), `sleep` и `disband` (Г6). Повторное касание снимает приказ. DOM здесь нет.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { REGIMENTS, REGIMENT_KINDS, SHIPS, SHIP_KINDS, UNIT_KINDS, type Bundle, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { ARMY, isBroken, medalsOf, strengthOf, type ArmyState, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState, type Unit, type Work } from '@imp/rules/modules/civilians';
import { NAVY, seaCell, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, regimentOpen, shipOpen, type TechnologyState } from '@imp/rules/modules/technology';
import { check, drop, orderOf, put, rouse, type Draft } from './draft.ts';
import { apart, forceOrderOf, putForce, type Key, type Point } from './forceOrders.ts';
import { provinceCell, provinceName } from './places.ts';
import { hiddenCells } from './unknown.ts';

/** Кнопка приказа книги: включён ли он, можно ли и каким будет черновик после касания. */
export interface Toggle {
  readonly on: boolean;
  readonly verdict: Verdict;
  readonly next: Draft;
  /** Во что: новый вид полка или корабля. */
  readonly to: string;
  /** Цена того, что касание добавит (или уже добавило). */
  readonly cost: Bundle;
}

export interface ForceRow<T> {
  readonly item: T;
  /** Прочий приказ черновика: поход, атака, плавание, задание. */
  readonly order?: Order;
  /** Улучшить или переделать; нет новее вида (или корабль не дома) — нет и кнопки. */
  readonly better?: Toggle;
}
export interface Group<T> {
  readonly id: string;
  readonly name: string;
  /** Куда смотреть на карте. */
  readonly at: Point | undefined;
  readonly rows: readonly ForceRow<T>[];
  /** Улучшить всех в области, если есть кого. */
  readonly all?: Toggle;
}

const point = (seen: Game, id: number): Point => ({ x: seen.board.cells[id]!.x, y: seen.board.cells[id]!.y });
const science = (seen: Game): TechnologyState => seen.state.modules[TECHNOLOGY] as TechnologyState;
const sum = (costs: readonly Bundle[]): Bundle => {
  const total: Partial<Record<string, number>> = {};
  for (const cost of costs) for (const [good, n] of Object.entries(cost)) total[good] = (total[good] ?? 0) + (n ?? 0);
  return total as Bundle;
};

export const upgrade = (power: PowerId, regiments: readonly string[]): Order => ({ power, order: 'upgrade', regiments });
export const refit = (power: PowerId, ships: readonly string[], kind: ShipKind): Order => ({ power, order: 'refit', ships, kind });

/** Из черновика: все имена в приказах этого вида (и того же нового вида корабля). */
const named = (draft: Draft, key: Key, kind: string, to?: string): string[] =>
  draft.filter((o) => o.order === kind && (to === undefined || o.kind === to)).flatMap((o) => (Array.isArray(o[key]) ? (o[key] as string[]) : []));
/** Снять имена с приказа книги; опустевший приказ уходит. */
const release = (draft: Draft, key: Key, kind: string, names: readonly string[]): Draft =>
  draft.flatMap((o) => {
    if (o.order !== kind || !Array.isArray(o[key])) return [o];
    const left = (o[key] as string[]).filter((n) => !names.includes(n));
    return left.length ? [{ ...o, [key]: left }] : [];
  });

/** Ш12, У24: новейший открытый вид рода полка. */
export const regimentTarget = (seen: Game, me: PowerId, kind: RegimentKind): RegimentKind =>
  REGIMENT_KINDS.filter((k) => REGIMENTS[k].arm === REGIMENTS[kind].arm && regimentOpen(science(seen), me, k)).at(-1) ?? kind;
/** Ш12: ткань при улучшении не нужна. */
export const upgradeCost = (kind: RegimentKind): Bundle => Object.fromEntries(Object.entries(REGIMENTS[kind].cost).filter(([good]) => good !== 'cloth')) as Bundle;

/** Щ9: лучший открытый вид того же класса ниже в таблице; нет такого — undefined. */
export const shipTarget = (seen: Game, me: PowerId, kind: ShipKind): ShipKind | undefined =>
  SHIP_KINDS.filter((k, i) => SHIPS[k].class === SHIPS[kind].class && i > SHIP_KINDS.indexOf(kind) && shipOpen(science(seen), me, k)).at(-1);

/** Улучшить полки `ids`: вместе с теми, что уже улучшаются, — материалы на всех сразу. Все уже в приказе — касание их снимает. */
export function upgradeToggle(seen: Game, me: PowerId, draft: Draft, regiments: readonly Regiment[]): Toggle | undefined {
  const able = regiments.filter((r) => regimentTarget(seen, me, r.kind) !== r.kind);
  if (!able.length) return undefined;
  const going = named(draft, 'regiments', 'upgrade');
  const ids = able.map((r) => r.id);
  const to = regimentTarget(seen, me, able[0]!.kind);
  const on = ids.every((id) => going.includes(id));
  const fresh = able.filter((r) => on || !going.includes(r.id));
  const cost = sum(fresh.map((r) => upgradeCost(regimentTarget(seen, me, r.kind))));
  if (on) return { on, verdict: { ok: true }, next: release(draft, 'regiments', 'upgrade', ids), to, cost };
  const order = upgrade(me, [...new Set([...going, ...ids])]);
  return { on, verdict: check(seen, order), next: putForce(draft, order), to, cost };
}

/** Переделать корабль: вместе с теми, что уже переделываются в тот же вид. */
export function refitToggle(seen: Game, me: PowerId, draft: Draft, ship: Ship): Toggle | undefined {
  const to = ship.at === undefined ? shipTarget(seen, me, ship.kind) : undefined;
  if (!to) return undefined;
  const going = named(draft, 'ships', 'refit', to);
  const on = going.includes(ship.id);
  const cost = SHIPS[to].cost as Bundle;
  if (on) return { on, verdict: { ok: true }, next: release(draft, 'ships', 'refit', [ship.id]), to, cost };
  const order = refit(me, [...going, ship.id], to);
  return { on, verdict: check(seen, order), next: putForce(draft, order), to, cost };
}

/** Прочий приказ полку или кораблю: тот, что не дала сама книга. */
const otherOrder = (draft: Draft, key: Key, id: string, own: string): Order | undefined => {
  const order = forceOrderOf(draft, key, id);
  return order?.order === own ? undefined : order;
};

/** Полки по областям, в порядке областей; разбитые — в конце своей области. */
export function armyGroups(seen: Game, me: PowerId, draft: Draft): Group<Regiment>[] {
  const mine = (seen.state.modules[ARMY] as ArmyState).regiments.filter((r) => r.owner === me);
  const provinces = [...new Set(mine.map((r) => r.province))].sort((a, b) => a - b);
  return provinces.map((province) => {
    const here = mine.filter((r) => r.province === province).sort((a, b) => Number(isBroken(a)) - Number(isBroken(b)));
    const cell = seen.board.provinces.get(province)?.cells.find((id) => !hiddenCells(seen, me).has(id));
    return {
      id: `p${province}`,
      name: provinceName(seen, me, province),
      at: provinceCell(seen, me, province) ?? (cell === undefined ? undefined : point(seen, cell)),
      rows: here.map((r) => ({ item: r, order: otherOrder(draft, 'regiments', r.id, 'upgrade'), better: upgradeToggle(seen, me, draft, [r]) })),
      all: here.length > 1 ? upgradeToggle(seen, me, draft, here) : undefined,
    };
  });
}

/** Ближний открытый город к клетке моря: по нему игрок узнаёт зону. */
function nearTown(seen: Game, me: PowerId, at: Point): string | undefined {
  const hidden = hiddenCells(seen, me);
  const towns = seen.board.towns.filter((t) => !hidden.has(t.cell));
  const best = towns.reduce<(typeof towns)[number] | undefined>((a, t) => (a && apart(seen.board, point(seen, a.cell), at) <= apart(seen.board, point(seen, t.cell), at) ? a : t), undefined);
  return best && provinceName(seen, me, best.province);
}

/** Корабли: сначала дома, в порту столицы, потом по зонам моря. */
export function fleetGroups(seen: Game, me: PowerId, draft: Draft): Group<Ship>[] {
  const mine = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me);
  const capital = capitalOf(seen.state.modules[POLITICS] as PoliticsState, me);
  const places = [...new Set(mine.map((s) => s.at ?? 0))].sort((a, b) => a - b);
  return places.map((zone) => {
    const here = mine.filter((s) => (s.at ?? 0) === zone);
    const first = here[0]!;
    const at = zone ? point(seen, seaCell(seen.board, { at: zone, spot: first.spot })) : capital === undefined ? undefined : point(seen, capital);
    const near = zone && at ? nearTown(seen, me, at) : undefined;
    const name = zone ? (near ? `Море · ${near}` : 'Море') : 'В порту';
    return { id: zone ? `z${zone}` : 'home', name, at, rows: here.map((s) => ({ item: s, order: otherOrder(draft, 'ships', s.id, 'refit'), better: refitToggle(seen, me, draft, s) })) };
  });
}

export interface UnitRow {
  readonly unit: Unit;
  readonly at: Point;
  /** Имя области, где стоит. */
  readonly place: string;
  /** Стройка, которую он ведёт. */
  readonly work?: Work;
  /** Приказ черновика. */
  readonly order?: Order;
  readonly sleep: Toggle;
  readonly disband: Toggle;
  /** Спит и ещё не разбужен: черновик, где его будят; иначе `null`. */
  readonly wake: Draft | null;
}

/** Г6: «спать» и «распустить» — приказ отряду; второй приказ заменяет первый, повторное касание снимает. */
function unitToggle(seen: Game, draft: Draft, unit: Unit, kind: 'sleep' | 'disband'): Toggle {
  const on = orderOf(draft, unit.id)?.order === kind;
  if (on) return { on, verdict: { ok: true }, next: drop(draft, unit.id), to: kind, cost: {} };
  const order: Order = { power: unit.power, order: kind, unit: unit.id };
  return { on, verdict: check(seen, order), next: put(draft, order), to: kind, cost: {} };
}

/** Свои гражданские отряды по видам, как в «Найме». */
export function unitRows(seen: Game, me: PowerId, draft: Draft): UnitRow[] {
  const { units, works } = seen.state.modules[CIVILIANS] as CiviliansState;
  return units
    .filter((u) => u.power === me)
    .sort((a, b) => UNIT_KINDS.indexOf(a.kind) - UNIT_KINDS.indexOf(b.kind))
    .map((unit) => ({
      unit,
      at: point(seen, unit.cell),
      place: provinceName(seen, me, seen.board.cells[unit.cell]!.province),
      work: works.find((w) => w.unit === unit.id),
      order: orderOf(draft, unit.id),
      sleep: unitToggle(seen, draft, unit, 'sleep'),
      disband: unitToggle(seen, draft, unit, 'disband'),
      wake: rouse(draft, unit),
    }));
}

/** Полоса силы полка (Ш14) или целости корабля, 0–100. */
export const strength = (r: Regiment): number => strengthOf(r.losses, medalsOf(r.points));
export const hull = (s: Ship): number => 100 - s.damage;
export { isBroken, medalsOf };
