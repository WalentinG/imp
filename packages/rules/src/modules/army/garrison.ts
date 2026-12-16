// Гарнизоны малых стран и племён (Ш2, Й15): на старте партии и у освобождённого племени (Й44).

import type { Board, ProvinceId } from '../../board/index.ts';
import type { DeepReadonly } from '../../core/index.ts';
import { GARRISON, TRIBE_GARRISON, type RegimentKind } from '../../content/index.ts';
import { capitalOf, type PoliticsState } from '../politics/api.ts';
import type { Regiment } from './api.ts';
import { newRegiment } from './enlist.ts';

type Settle = (kinds: readonly RegimentKind[], where: ProvinceId) => void;

const settler = (regiments: Regiment[], owner: string): Settle => (kinds, where) => kinds.forEach((kind) => regiments.push(newRegiment(regiments, owner, kind, where)));
const seat = (board: Board, politics: DeepReadonly<PoliticsState>, country: string): ProvinceId => board.cells[capitalOf(politics, country)]!.province;

/** Полки малой страны стоят в её столице. */
export const settleMinor = (regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, minor: string): void => settler(regiments, minor)(GARRISON, seat(board, politics, minor));

/** Й15: у племени полки в каждой области, какая у него есть. */
export function settleTribe(regiments: Regiment[], board: Board, politics: DeepReadonly<PoliticsState>, tribe: string): void {
  const settle = settler(regiments, tribe);
  const capital = seat(board, politics, tribe);
  settle(TRIBE_GARRISON.capital, capital);
  for (const id of board.provinces.keys()) if (id !== capital && politics.owners[id] === tribe) settle(TRIBE_GARRISON.province, id);
}
