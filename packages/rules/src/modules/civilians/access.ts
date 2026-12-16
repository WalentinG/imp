// Кому куда можно: переходы по чужой земле и что с отрядом, когда стоять там больше нельзя (Г4, Г5, Й10, Й11, Й28).

import type { DeepReadonly, GameEvent, PowerId } from '../../core/index.ts';
import type { Board, CellId } from '../../board/index.ts';
import type { UnitKind } from '../../content/index.ts';
import type { Settings } from '../../engine/index.ts';
import { ownerOf, playing, type Annexed, type PoliticsState } from '../politics/api.ts';
import type { CiviliansState, Returned } from './api.ts';
import { hiddenFrom } from './hidden.ts';
import { freePlaces } from './hire.ts';

/** На что смотрят правила о земле. */
export interface Land {
  readonly board: Board;
  readonly settings: Settings;
  readonly politics: DeepReadonly<PoliticsState>;
  readonly state: DeepReadonly<CiviliansState>;
}

/** Почему отряду этого вида нельзя на клетку суши; null — можно. Й10: старатель ходит ещё по малым странам, племенам и ничьим областям. */
function barred({ board, settings, politics }: Land, power: PowerId, kind: UnitKind, cell: CellId): string | null {
  const owner = ownerOf(board, politics, cell);
  if (owner === power) return null;
  const open = kind === 'explorer' && board.cells[cell]!.province !== 0 && (owner === null || !settings.powers.includes(owner));
  return open ? null : 'чужая клетка';
}

/** Почему отряд не послать на клетку карты; null — можно. Й11: о закрытой клетке не сказано даже, море ли там. */
export function offLimits(land: Land, power: PowerId, kind: UnitKind, cell: CellId): string | null {
  if (hiddenFrom(land.board, land.settings, land.state, power).has(cell)) return 'земля не открыта';
  return land.board.cells[cell]!.terrain!.water ? 'море' : barred(land, power, kind, cell);
}

/** Г5, Й28: отряды, которым больше нельзя стоять, где стоят. На захваченной земле гибнут, с остальной возвращаются домой, как купленные (О4); места дома нет — тоже гибнут. Меняет `state`. */
export function evict({ state, ...land }: Land & { readonly state: CiviliansState }, events: readonly GameEvent[]): GameEvent[] {
  const { board, settings, politics } = land;
  const out: GameEvent[] = [];
  const alive = playing(board, settings, politics);
  const annexed = events.filter((e) => e.type === 'politics/annexed').map((e) => e.data as Annexed);
  for (const unit of [...state.units]) {
    const { id, power, kind, cell } = unit;
    const plays = alive.includes(power);
    if (plays && !barred({ ...land, state }, power, kind, cell)) continue;
    const owner = ownerOf(board, politics, cell);
    const peaceful = owner === null || !settings.powers.includes(owner) || annexed.some((a) => a.power === owner && a.provinces.includes(board.cells[cell]!.province));
    const home = plays && peaceful ? freePlaces(board, politics, state, power)[0] : undefined;
    state.works = state.works.filter((w) => w.unit !== id);
    if (home === undefined) {
      state.units = state.units.filter((u) => u !== unit);
      out.push({ type: 'civilians/died', data: { unit: id, power, cell } });
    } else {
      unit.cell = home;
      out.push({ type: 'civilians/returned', data: { power, unit: id, cell: home } satisfies Returned });
    }
  }
  return out;
}
