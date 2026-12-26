// Что другие модули видят у civilians: гражданские отряды и всё, что они оставляют
// на земле, — уровни клеток, дороги, рельсы, порты, улучшенные города, форты, месторождения, идущие стройки.

import type { DeepReadonly, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import type { Good, Ore, UnitKind } from '../../content/index.ts';

/** Й5, Й6: что от державы скрыто. */
export { hiddenFrom } from './hidden.ts';

export const CIVILIANS = 'civilians';

/** Данные события civilians/discovered: что держава открыла в этот ход (Й7, Й8). */
export interface Discovered {
  readonly power: PowerId;
  readonly cells: readonly CellId[];
}

/** Данные события civilians/returned: отряд вернулся домой, стоять на чужой земле ему больше нельзя (Й28). */
export interface Returned {
  readonly power: PowerId;
  readonly unit: string;
  /** Где он теперь. */
  readonly cell: CellId;
}

/** Данные события civilians/bought: держава купила клетку (Й21). */
export interface Bought {
  readonly power: PowerId;
  readonly cell: CellId;
  readonly price: number;
}

/** Данные события civilians/lotLost: покупка пропала, область сменила хозяина. */
export interface LotLost {
  readonly power: PowerId;
  readonly cell: CellId;
}

export interface Unit {
  /** "portugal-builder-1". */
  id: string;
  power: PowerId;
  kind: UnitKind;
  cell: CellId;
  asleep: boolean;
}

export type WorkKind = 'level' | 'road' | 'rail' | 'port' | 'town' | 'fort' | 'survey';

export interface Work {
  unit: string;
  power: PowerId;
  kind: WorkKind;
  cell: CellId;
  /** Второй конец дороги или рельсов; у остальных работ null. */
  to: CellId | null;
  turnsLeft: number;
}

export interface CiviliansState {
  units: Unit[];
  works: Work[];
  /** Уровень клетки; клеток уровня 0 здесь нет. */
  levels: Record<CellId, number>;
  /** Дороги между соседними клетками, меньший номер первым. */
  roads: [CellId, CellId][];
  /** Ж2: рельсы; лежат только поверх дорог и записаны так же. */
  rails: [CellId, CellId][];
  /** Порты, кроме столиц держав: те порт всегда (П3). У малой страны порт столицы записан и здесь (З3). */
  ports: CellId[];
  /** Ж8: клетки улучшенных городов. */
  towns: CellId[];
  /** Г25: клетка города → уровень форта. */
  forts: Record<CellId, number>;
  /** Где что лежит на самом деле (К6). Державы этого не видят, см. surveys. */
  deposits: Record<CellId, Ore>;
  /** Что разведала держава: вид руды или null — пусто (Г30, Г31). */
  surveys: Record<PowerId, Record<CellId, Ore | null>>;
  /** Й21: клетка чужой страны → держава, которая её купила. */
  lots: Record<CellId, PowerId>;
  /** Й6: какие клетки Нового Света держава открыла, по возрастанию номера; без племён — пусто. */
  seen: Record<PowerId, CellId[]>;
}

type State = DeepReadonly<CiviliansState>;

export const levelOf = (state: State, cell: CellId): number => state.levels[cell] ?? 0;
/** Й21: кто купил клетку; null — никто. */
export const lotOf = (state: State, cell: CellId): PowerId | null => state.lots[cell] ?? null;
export const fortOf = (state: State, cell: CellId): number => state.forts[cell] ?? 0;

const joined = (pairs: State['roads'], a: CellId, b: CellId): boolean => pairs.some(([u, v]) => (u === a && v === b) || (u === b && v === a));
export const hasRoad = (state: State, a: CellId, b: CellId): boolean => joined(state.roads, a, b);
export const hasRail = (state: State, a: CellId, b: CellId): boolean => joined(state.rails, a, b);

/** Й27: первый отряд державы на клетке; без `power` — первый, чей бы ни был. */
export const unitAt = (state: State, cell: CellId, power?: PowerId): DeepReadonly<Unit> | undefined => state.units.find((u) => u.cell === cell && (power === undefined || u.power === power));

/** К2–К5: что клетка вырабатывает за ход; null — ничего. Рыба сюда не входит (К7, её собирает порт). */
export function yieldOf(board: Board, state: State, cell: CellId): { good: Good; amount: number } | null {
  const terrain = board.cells[cell]?.terrain;
  const amount = levelOf(state, cell);
  if (!terrain || terrain.water || !terrain.resource || amount === 0) return null;
  const good = terrain.needsSurvey ? state.deposits[cell] : (terrain.resource as Good);
  return good ? { good, amount } : null;
}

/** Г31: месторождения, которые держава нашла. */
export function knownDeposits(state: State, power: PowerId): Record<CellId, Ore> {
  const found: Record<CellId, Ore> = {};
  for (const [cell, ore] of Object.entries(state.surveys[power] ?? {})) if (ore) found[Number(cell)] = ore;
  return found;
}
