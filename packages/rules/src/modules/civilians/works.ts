// Стройки: каждый ход на шаг, законченные вступают в силу (Г10–Г31, Ж4–Ж10).

import type { DeepReadonly, GameEvent } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import { cellsOf, ownerOf, type PoliticsState } from '../politics/api.ts';
import { fortOf, levelOf, type CiviliansState, type Work } from './api.ts';

/** Кладёт участок в список: меньший номер клетки первым, список по порядку. */
function lay(sections: [CellId, CellId][], a: CellId, b: CellId): void {
  sections.push(a < b ? [a, b] : [b, a]);
  sections.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

/** Продвигает все стройки на ход. Меняет `state`. */
export function advance(state: CiviliansState, board: Board, politics: DeepReadonly<PoliticsState>): GameEvent[] {
  const events: GameEvent[] = [];
  const going: Work[] = [];
  for (const work of state.works) {
    if (work.turnsLeft > 1) {
      going.push({ ...work, turnsLeft: work.turnsLeft - 1 });
      continue;
    }
    const { power, cell } = work;
    if (work.kind === 'level') {
      state.levels[cell] = levelOf(state, cell) + 1;
      events.push({ type: 'civilians/improved', data: { power, cell, level: state.levels[cell] } });
    } else if (work.kind === 'road' || work.kind === 'rail') {
      const to = work.to!;
      const road = work.kind === 'road';
      lay(road ? state.roads : state.rails, cell, to);
      events.push({ type: road ? 'civilians/roadBuilt' : 'civilians/railBuilt', data: { power, from: cell, to } });
      // Г20а, Ж5: инженер и путеец идут на дальний конец участка, даже если там свой отряд; на захваченную землю не идут (Э2).
      if (ownerOf(board, politics, to) === ownerOf(board, politics, cell)) {
        state.units.find((u) => u.id === work.unit)!.cell = to;
        events.push({ type: 'civilians/moved', data: { unit: work.unit, power, from: cell, to } });
      }
    } else if (work.kind === 'port') {
      state.ports = [...state.ports, cell].sort((a, b) => a - b);
      events.push({ type: 'civilians/portBuilt', data: { power, cell } });
    } else if (work.kind === 'town') {
      state.towns = [...state.towns, cell].sort((a, b) => a - b);
      events.push({ type: 'civilians/townUpgraded', data: { power, cell } });
    } else if (work.kind === 'fort') {
      state.forts[cell] = fortOf(state, cell) + 1;
      events.push({ type: 'civilians/fortBuilt', data: { power, province: board.cells[cell]!.province, cell, level: state.forts[cell] } });
    } else {
      const found = state.deposits[cell] ?? null;
      (state.surveys[power] ??= {})[cell] = found;
      events.push({ type: 'civilians/surveyed', data: { power, cell, found } });
    }
  }
  state.works = going;
  return events;
}

/** Г33: рудник на своей земле разведывать не нужно — держава знает, что он добывает, с хода, когда клетка стала её. Меняет `state`. */
export function inspect(state: CiviliansState, board: Board, politics: DeepReadonly<PoliticsState>, powers: readonly string[]): GameEvent[] {
  const events: GameEvent[] = [];
  for (const power of powers)
    for (const cell of cellsOf(board, politics, power)) {
      if (!board.cells[cell]!.terrain?.needsSurvey || levelOf(state, cell) === 0 || state.surveys[power]?.[cell] !== undefined) continue;
      const found = state.deposits[cell] ?? null;
      (state.surveys[power] ??= {})[cell] = found;
      events.push({ type: 'civilians/surveyed', data: { power, cell, found } });
    }
  return events;
}

