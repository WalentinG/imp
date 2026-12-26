// Снимок игровых слоёв для мира и UI: поля Grid v1 по docs/board-contract.md, версия 6.
// Собирается из частей состояния модулей только через их api.ts.

import type { PowerId } from '../core/index.ts';
import type { Board, Cell } from '../board/index.ts';
import type { Ore, UnitKind } from '../content/index.ts';
import type { GameState } from '../engine/index.ts';
import { ARMY, type ArmyState } from '../modules/army/api.ts';
import { CIVILIANS, knownDeposits, type CiviliansState } from '../modules/civilians/api.ts';
import { NAVY, type NavyState } from '../modules/navy/api.ts';
import { POLITICS, capitalCells, capitalOf, type PoliticsState } from '../modules/politics/api.ts';
import { armyCell, realms, sightOf } from './closed.ts';

export interface TownView {
  x: number;
  y: number;
  type: 'capital' | 'town';
  name: string;
  province: number;
  /** Город улучшен строителем и даёт материалы (Ж8). */
  upgraded?: true;
}
export interface UnitView {
  x: number;
  y: number;
  /** Й27: на одной клетке бывают отряды разных держав. */
  owner: PowerId;
  kind: UnitKind;
}
export interface WorkView {
  x: number;
  y: number;
  kind: 'level' | 'road' | 'rail' | 'port' | 'town' | 'fort';
  turnsLeft: number;
}
export interface FortView {
  x: number;
  y: number;
  level: number;
}
/** Полки одной области; клетка — её город, без города — первая клетка области. */
export interface ArmyView {
  x: number;
  y: number;
  owner: string;
  /** Число полков. */
  size: number;
}
/** Корабли одной державы на одной клетке: в море — где флот стоит (Щ51), чужой с высадкой — у берега цели (Щ53), дома — клетка порта-столицы. */
export interface FleetView {
  x: number;
  y: number;
  owner: string;
  size: number;
}
/** Й21: клетка чужой страны, которую купила держава `owner`. */
export interface LotView {
  x: number;
  y: number;
  owner: PowerId;
}
export type RoadView = [x: number, y: number, u: number, v: number];

/** `board` контракта. Порядок внутри полей постоянный: по рядам сверху вниз, в ряду слева направо. */
export interface BoardView {
  /** Й5: клетки, которых держава ещё не открыла; ничего из стоящего на них в снимке нет. */
  hidden: string[];
  levels: Record<string, number>;
  towns: TownView[];
  roads: RoadView[];
  /** Участок с рельсами стоит и в roads. */
  rails: RoadView[];
  ports: { x: number; y: number }[];
  forts: FortView[];
  armies: ArmyView[];
  fleets: FleetView[];
  units: UnitView[];
  owners: Record<string, PowerId>;
  /** Й37: племя-колония → хозяин; видно, если открыта хотя бы одна её клетка. */
  colonies: Record<string, PowerId>;
  /** Купленное видно всем. */
  lots: LotView[];
  deposits: Record<string, Ore>;
  works: WorkView[];
}

export const EMPTY_BOARD: BoardView = Object.freeze({ hidden: [], levels: {}, towns: [], roads: [], rails: [], ports: [], forts: [], armies: [], fleets: [], units: [], owners: {}, colonies: {}, lots: [], deposits: {}, works: [] });

const byCell = (a: { x: number; y: number }, b: { x: number; y: number }): number => a.y - b.y || a.x - b.x;
/** По клетке, на одной клетке — по названию державы. */
const byOwner = (a: UnitView | FleetView, b: UnitView | FleetView): number => byCell(a, b) || (a.owner < b.owner ? -1 : a.owner > b.owner ? 1 : 0);
const byWord = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const bySection = (a: RoadView, b: RoadView): number => a[1] - b[1] || a[0] - b[0] || a[3] - b[3] || a[2] - b[2];
const keyOrder = (a: string, b: string): number => {
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return ay! - by! || ax! - bx!;
};
const sortKeys = <T>(record: Record<string, T>, order: (a: string, b: string) => number): Record<string, T> =>
  Object.fromEntries(Object.keys(record).sort(order).map((k) => [k, record[k]!]));

/** Приводит снимок к постоянному порядку: два снимка с одним содержимым равны и как JSON. */
export function canonical(board: BoardView): BoardView {
  return {
    hidden: [...board.hidden].sort(keyOrder),
    levels: sortKeys(board.levels, keyOrder),
    towns: [...board.towns].sort(byCell),
    roads: [...board.roads].sort(bySection),
    rails: [...board.rails].sort(bySection),
    ports: [...board.ports].sort(byCell),
    forts: [...board.forts].sort(byCell),
    armies: [...board.armies].sort(byCell),
    fleets: [...board.fleets].sort(byOwner),
    units: [...board.units].sort((a, b) => byOwner(a, b) || byWord(a.kind, b.kind)),
    owners: sortKeys(board.owners, (a, b) => Number(a) - Number(b)),
    colonies: sortKeys(board.colonies, (a, b) => (a < b ? -1 : 1)),
    lots: [...board.lots].sort(byCell),
    deposits: sortKeys(board.deposits, keyOrder),
    works: [...board.works].sort((a, b) => byCell(a, b) || byWord(a.kind, b.kind) || a.turnsLeft - b.turnsLeft),
  };
}

/**
 * Что держава видит на карте. Скрыто то, чего она знать не должна: месторождения,
 * которые не разведала (Г31), и закрытые земли Нового Света со всем, что на них (Й5). Тумана войны нет — на открытой земле чужие отряды, стройки и полки видны.
 */
export function viewFor(board: Board, state: GameState, power: PowerId): BoardView {
  if (!state.settings.powers.includes(power)) throw new Error(`Нет державы ${power}`);
  const politics = state.modules[POLITICS] as PoliticsState;
  const land = state.modules[CIVILIANS] as CiviliansState;
  const { regiments } = state.modules[ARMY] as ArmyState;
  // Контракт: столица — порт всегда и в ports не входит. Столица присоединённой (А13) или павшей (Э5) страны — обычный город.
  const capitals = new Set(capitalCells(board, politics));
  const cell = (id: number): Cell => board.cells[id]!;
  const xy = (id: number): { x: number; y: number } => ({ x: cell(id).x, y: cell(id).y });
  const section = ([a, b]: readonly [number, number]): RoadView => [cell(a).x, cell(a).y, cell(b).x, cell(b).y];
  const key = (id: number | string): string => `${cell(Number(id)).x},${cell(Number(id)).y}`;
  const sight = sightOf(board, state, power);
  const open = sight.cell;
  const keyed = <T>(record: Readonly<Record<number, T>>): Record<string, T> =>
    Object.fromEntries(Object.entries(record).filter(([id]) => open(Number(id))).map(([id, value]) => [key(id), value as T]));

  /** Ш1: в области полки одного владельца. */
  const armies = [...board.provinces.keys()].filter(sight.regiments).flatMap((id): ArmyView[] => {
    const here = regiments.filter((r) => r.province === id);
    return here.length ? [{ ...xy(armyCell(board, id)), owner: here[0]!.owner, size: here.length }] : [];
  });

  /** Щ15: корабли в зоне или дома, по одному отряду на державу и клетку. */
  const ships = (state.modules[NAVY] as NavyState).ships.filter(sight.ship);
  const spot = (s: (typeof ships)[number]): string => `${s.owner}|${sight.berth(s) ?? 'home'}`;
  const fleets = [...new Map(ships.map((s) => [spot(s), s])).values()].map((first): FleetView => {
    const id = sight.berth(first) ?? capitalOf(politics, first.owner);
    return { ...xy(id), owner: first.owner, size: ships.filter((s) => spot(s) === spot(first)).length };
  });

  return canonical({
    hidden: [...sight.hidden].map(key),
    levels: keyed(land.levels),
    towns: board.towns.filter((t) => open(t.cell)).map((t) => ({ ...xy(t.cell), type: t.capital && capitals.has(t.cell) ? 'capital' : 'town', name: t.name, province: t.province, ...(land.towns.includes(t.cell) ? { upgraded: true as const } : {}) })),
    roads: land.roads.filter((r) => r.every(open)).map(section),
    rails: land.rails.filter((r) => r.every(open)).map(section),
    ports: land.ports.filter((id) => !capitals.has(id) && open(id)).map(xy),
    forts: Object.entries(land.forts).filter(([id]) => open(Number(id))).map(([id, level]) => ({ ...xy(Number(id)), level })),
    armies,
    fleets,
    units: land.units.filter((u) => open(u.cell)).map((u) => ({ ...xy(u.cell), owner: u.power, kind: u.kind })),
    ...realms(politics, sight),
    lots: Object.entries(land.lots).filter(([id]) => open(Number(id))).map(([id, owner]) => ({ ...xy(Number(id)), owner })),
    deposits: keyed(knownDeposits(land, power)),
    works: land.works.flatMap((w) => (w.kind === 'survey' || !open(w.cell) ? [] : [{ ...xy(w.cell), kind: w.kind, turnsLeft: w.turnsLeft }])),
  });
}
