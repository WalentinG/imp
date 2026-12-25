// Гарнизоны малых стран и племён (Ш2, Й15): на старте партии и у освобождённого племени (Й44). Стартовые полки держав из настройки (Ъ30).

import type { Board, ProvinceId } from '../../board/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { GARRISON, TRIBE_GUARDS, TRIBE_JOINS, TRIBE_WEALTH, isRegiment, landWorth, type RegimentKind } from '../../content/index.ts';
import { capitalOf, type PoliticsState } from '../politics/api.ts';
import type { Regiment } from './api.ts';
import { newRegiment } from './enlist.ts';

type Settle = (kinds: readonly RegimentKind[], where: ProvinceId) => void;

const settler = (regiments: Regiment[], owner: string): Settle => (kinds, where) => kinds.forEach((kind) => regiments.push(newRegiment(regiments, owner, kind, where)));
const seat = (board: Board, politics: DeepReadonly<PoliticsState>, country: string): ProvinceId => board.cells[capitalOf(politics, country)]!.province;

/** Полки малой страны стоят в её столице. */
export const settleMinor = (regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, minor: string): void => settler(regiments, minor)(GARRISON, seat(board, politics, minor));

/** Ъ30: полки державы сверх общего стоят в её столице. */
export function settlePower(regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, power: string, kinds: readonly RegimentKind[]): void {
  for (const kind of kinds) if (!isRegiment(kind)) throw new Error(`army: нет полка ${String(kind)}`);
  settler(regiments, power)(kinds, seat(board, politics, power));
}

/** Й15: чем богаче земля области, тем больше в ней полков. Смотрим на то, что видно по карте: что под горами на самом деле, гарнизон не выдаёт. */
const wealthOf = (board: Board, province: ProvinceId): number => {
  const worth = board.provinces.get(province)!.cells.reduce((sum, cell) => sum + landWorth(board.cells[cell]!.code), 0);
  return TRIBE_WEALTH.filter((step) => worth >= step).length;
};

/** Й15: у племени полки в каждой области, какая у него есть. */
export function settleTribe(regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, tribe: string): void {
  const capital = seat(board, politics, tribe);
  for (const id of [capital, ...[...board.provinces.keys()].filter((p) => p !== capital && politics.owners[p] === tribe)]) {
    const { pikemen, bowmen } = TRIBE_GUARDS[id === capital ? 'capital' : 'province'][wealthOf(board, id)]!;
    settler(regiments, tribe)([...Array<RegimentKind>(pikemen).fill('pikemen'), ...Array<RegimentKind>(bowmen).fill('bowmen')], id);
  }
}

/** Й41: кто из полков племени переходит хозяину колонии; остальные расходятся по домам — даром войска не достаётся, и кормить его не надо. */
export function joining(guards: readonly Regiment[], capital: ProvinceId): Regiment[] {
  const taken = new Map<string, number>();
  return guards.filter(({ province, kind }) => {
    const key = `${province}:${kind}`;
    taken.set(key, (taken.get(key) ?? 0) + 1);
    return taken.get(key)! <= TRIBE_JOINS[province === capital ? 'capital' : 'province'];
  });
}
