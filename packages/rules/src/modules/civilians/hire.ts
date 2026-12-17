// Покупка гражданских отрядов: приказ `hire` (О1–О5, Г3, Ж1).

import { OK, no, type DeepReadonly, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { distance, type Board, type CellId } from '../../board/index.ts';
import { UNIT_COST, UNIT_KINDS, type UnitKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, capitalOf, cellsOf, type PoliticsState } from '../politics/api.ts';
import { STOCK, available, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, merchantsOpen, railTerrain, type TechnologyState } from '../technology/api.ts';
import { CIVILIANS, unitAt, type CiviliansState, type Unit } from './api.ts';

type State = DeepReadonly<CiviliansState>;

/** О4: где встанет купленный отряд: столица, иначе ближайшая к ней свободная своя клетка суши. */
export function freePlaces(board: Board, politics: DeepReadonly<PoliticsState>, state: State, power: PowerId): CellId[] {
  const capital = board.cells[capitalOf(politics, power)]!;
  const far = (id: CellId): number => distance(board, board.cells[id]!, capital);
  // Номера клеток идут по y, потом по x — это и есть порядок при равном расстоянии.
  return cellsOf(board, politics, power)
    .filter((id) => board.cells[id]!.terrain?.water === false && !unitAt(state, id, power))
    .sort((a, b) => far(a) - far(b) || a - b);
}

/** Номер больше всех живущих: после роспуска первого из двух имя второго не повторится. */
export function newUnit(state: State, power: PowerId, kind: UnitKind, cell: CellId): Unit {
  const prefix = `${power}-${kind}-`;
  const taken = state.units.filter((u) => u.power === power && u.kind === kind).map((u) => Number(u.id.slice(prefix.length)));
  return { id: `${prefix}${Math.max(0, ...taken) + 1}`, power, kind, cell, asleep: false };
}

interface Hire {
  readonly order: Order;
  readonly kind: UnitKind;
  readonly claim: string;
  /** Свободной клетки на этот отряд уже не хватает: денег за него не просим. */
  readonly crowded: boolean;
}

/** О5: покупки хода по порядку приказов. Места считаются на начало хода: переходы их числа не меняют. */
export function hires(orders: readonly Order[], board: Board, politics: DeepReadonly<PoliticsState>, atStart: State): Hire[] {
  const count: Record<PowerId, number> = {};
  return orders
    .filter((o) => o.order === 'hire')
    .map((order, i) => {
      const n = (count[order.power] = (count[order.power] ?? 0) + 1);
      return { order, kind: order.kind as UnitKind, claim: `${CIVILIANS}:hire:${i}`, crowded: n > freePlaces(board, politics, atStart, order.power).length };
    });
}

export const checkHire = (order: Order, ctx: ReadCtx): Verdict => {
  if (!(UNIT_KINDS as readonly unknown[]).includes(order.kind)) return no('нет такого вида отряда');
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  if (order.kind === 'railBuilder' && !railTerrain(science, order.power).length) return no('нужна наука');
  if (order.kind === 'merchant' && !merchantsOpen(science, order.power)) return no('нужна наука'); // Й20
  const shelf = ctx.read<StockState>(STOCK)[order.power]!;
  if (available(shelf, 'money') < (UNIT_COST.money ?? 0)) return no('не хватает денег');
  if (shelf.paper < (UNIT_COST.paper ?? 0)) return no('не хватает бумаги');
  const places = freePlaces(ctx.board, ctx.read<PoliticsState>(POLITICS), ctx.read<CiviliansState>(CIVILIANS), order.power);
  return places.length ? OK : no('нет свободной своей клетки');
};
