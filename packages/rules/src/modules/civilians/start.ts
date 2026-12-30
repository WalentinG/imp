// Земля на начало партии: клетки вокруг столиц держав (К8), клетки и порты у городов малых стран (З2, З3).

import type { Board, CellId } from '../../board/index.ts';
import { CAPITAL_RING_LEVEL } from '../../content/index.ts';
import { capitalOf, cellsOf, type PoliticsState } from '../politics/api.ts';
import type { CiviliansState } from './api.ts';

/** К8, З2: стартовый уровень клеткам, которые дают ресурс. Руда — только с `ores` и там, где месторождение есть. */
export function raise(state: CiviliansState, board: Board, cells: readonly CellId[], ores: boolean): void {
  for (const id of cells) {
    const terrain = board.cells[id]!.terrain!;
    if (!terrain.resource || terrain.water || terrain.maxLevel === 0) continue;
    if (terrain.needsSurvey && !(ores && state.deposits[id])) continue;
    state.levels[id] = Math.min(CAPITAL_RING_LEVEL, terrain.maxLevel);
  }
}

/** З3: вода или река в самой клетке или в соседней, как рыба в К7. Это шире, чем место для порта инженера (Г21). */
export const byWater = (board: Board, town: CellId): boolean =>
  [town, ...board.cells[town]!.neighbors].some((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river);

/** З2, З3: земля и порты у всех городов малой страны, у племени — только у столицы (Й12); отрядов у них нет (З4). */
export function settleMinor(state: CiviliansState, board: Board, politics: PoliticsState, minor: string, tribe: boolean): void {
  const own = new Set(cellsOf(board, politics, minor));
  for (const { cell } of board.towns.filter((t) => (tribe ? t.cell === capitalOf(politics, minor) : own.has(t.cell)))) {
    raise(state, board, board.cells[cell]!.neighbors.filter((n) => own.has(n)), true);
    if (byWater(board, cell)) state.ports.push(cell);
  }
  state.ports.sort((a, b) => a - b);
}
