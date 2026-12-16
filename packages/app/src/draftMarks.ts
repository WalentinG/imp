// Приказы черновика на карте: откуда, куда и каким значком. DOM здесь нет.
import type { Game, Order, PowerId } from '@imp/rules';
import { zoneCell } from '@imp/rules/board';
import { ARMY, type ArmyState } from '@imp/rules/modules/army';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { POLITICS, capitalOf, type PoliticsState } from '@imp/rules/modules/politics';
import type { Draft } from './draft.ts';
import type { Point } from './forceOrders.ts';
import { provinceCell } from './places.ts';
import { hiddenCells } from './unknown.ts';

export interface Mark {
  readonly from: Point;
  readonly to: Point;
  /** Имя приказа: по нему карта берёт значок. */
  readonly sign: string;
}

export function draftMarks(seen: Game, me: PowerId, draft: Draft): Mark[] {
  const { board, state } = seen;
  const point = (id: number | null | undefined): Point | null => (id == null ? null : board.cells[id] ?? null);
  const home = (): Point | null => point(capitalOf(state.modules[POLITICS] as PoliticsState, me));
  const town = (province: unknown): Point | null => {
    const hidden = hiddenCells(seen, me);
    return provinceCell(seen, me, Number(province)) ?? point(board.provinces.get(Number(province))?.cells.find((id) => !hidden.has(id)));
  };
  const ends = (order: Order): [Point | null | undefined, Point | null | undefined] => {
    if (order.unit) {
      const from = point((state.modules[CIVILIANS] as CiviliansState).units.find((u) => u.id === order.unit)?.cell);
      return [from, typeof order.x === 'number' && typeof order.y === 'number' ? { x: order.x, y: order.y } : from];
    }
    if (Array.isArray(order.regiments)) {
      const first = (state.modules[ARMY] as ArmyState).regiments.find((r) => r.id === (order.regiments as string[])[0]);
      return [town(first?.province), town(order.to)];
    }
    if (Array.isArray(order.ships)) {
      const first = (state.modules[NAVY] as NavyState).ships.find((s) => s.id === (order.ships as string[])[0]);
      const from = first?.at === undefined ? home() : point(zoneCell(board, first.at));
      if (Array.isArray(order.to)) return [from, { x: Number(order.to[0]), y: Number(order.to[1]) }];
      return [from, order.to === 'home' ? home() : typeof order.to === 'number' ? town(order.to) : from];
    }
    return [null, null];
  };
  return draft.flatMap((order) => {
    const [from, to] = ends(order);
    return from && to ? [{ from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, sign: order.order }] : [];
  });
}
