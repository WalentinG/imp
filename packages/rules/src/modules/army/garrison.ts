// Гарнизоны малых стран и племён (Ш2, Й15): на старте партии и у освобождённого племени (Й44). Стартовые полки держав из настройки (Ъ30).

import type { Board, ProvinceId } from '../../board/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { GARRISON, TRIBE_GARRISON, isRegiment, type RegimentKind } from '../../content/index.ts';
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

/** Й15: у племени полки в каждой области, какая у него есть. */
export function settleTribe(regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, tribe: string): void {
  const settle = settler(regiments, tribe);
  const capital = seat(board, politics, tribe);
  settle(TRIBE_GARRISON.capital, capital);
  for (const id of board.provinces.keys()) if (id !== capital && politics.owners[id] === tribe) settle(TRIBE_GARRISON.province, id);
}
