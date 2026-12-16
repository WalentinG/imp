// Постройка кораблей: приказ `build` (Щ3–Щ5). Материалы и крестьянин — в фазе 0, новый корабль — в фазе `production`.

import { OK, no, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { SHIPS, isShip, type Bundle, type ShipKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { INDUSTRY, type IndustryState } from '../industry/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, shipOpen, type TechnologyState } from '../technology/api.ts';
import { NAVY } from './api.ts';

const peasantsOf = (ctx: ReadCtx, power: PowerId): number => ctx.read<IndustryState>(INDUSTRY).workers[power]!.peasant.total;

/** { order: 'build', kind: 'fluyte', count: 2 }. Щ5: любой открытый вид, старые не закрываются. */
export function checkBuild(order: Order, ctx: ReadCtx): Verdict {
  const { power, kind, count } = order;
  if (!isShip(kind)) return no('нет такого вида корабля');
  if (!shipOpen(ctx.read<TechnologyState>(TECHNOLOGY), power, kind)) return no('нужна наука');
  if (!Number.isSafeInteger(count) || (count as number) < 1) return no('число не целое или меньше 1');
  if (peasantsOf(ctx, power) < (count as number)) return no('не хватает крестьян');
  const cost: Bundle = Object.fromEntries(Object.entries(SHIPS[kind].cost).map(([good, n]) => [good, n * (count as number)]));
  return has(ctx.read<StockState>(STOCK), power, cost) ? OK : no('не хватает материалов');
}

interface Laying {
  readonly order: Order;
  readonly kind: ShipKind;
  readonly claim: string;
  /** Крестьянина на этот корабль уже нет: материалов за него не просим. */
  readonly short: boolean;
}

/** Щ3: каждый корабль хода — отдельная оплата; крестьяне достаются им по порядку приказов. Корабли первые в очереди на крестьян: полки берут то, что осталось. */
export function layings(orders: readonly Order[], ctx: ReadCtx): Laying[] {
  const taken: Record<PowerId, number> = {};
  return orders
    .filter((o) => o.order === 'build')
    .flatMap((order) => Array.from({ length: order.count as number }, () => order))
    .map((order, i) => {
      const n = (taken[order.power] = (taken[order.power] ?? 0) + 1);
      return { order, kind: order.kind as ShipKind, claim: `${NAVY}:build:${i}`, short: n > peasantsOf(ctx, order.power) };
    });
}
