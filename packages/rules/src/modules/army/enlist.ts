// Наём полков: приказ `enlist` (Ш3–Ш6), какие виды открыты (У23, У24).

import { OK, no, type DeepReadonly, type GameEvent, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import type { ProvinceId } from '../../board/index.ts';
import { REGIMENTS, REGIMENT_KINDS, isRegiment, isTribal, type Arm, type Bundle, type RegimentKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { INDUSTRY, type IndustryState } from '../industry/api.ts';
import { crewAsked } from '../navy/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, regimentOpen, type TechnologyState } from '../technology/api.ts';
import { ARMY, type Regiment } from './api.ts';

const peasantsOf = (ctx: ReadCtx, power: PowerId): number => ctx.read<IndustryState>(INDUSTRY).workers[power]!.peasant.total;

/** У24: новейший открытый державе вид рода; undefined — не открыт ни один. */
export function newest(ctx: ReadCtx, power: PowerId, arm: Arm): RegimentKind | undefined {
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  return REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm && regimentOpen(science, power, kind)).at(-1);
}

/** { order: 'enlist', kind: 'pikemen', count: 2 }. */
export function checkEnlist(order: Order, ctx: ReadCtx): Verdict {
  const { power, kind, count } = order;
  if (!isRegiment(kind) || isTribal(kind)) return no('нет такого вида полка');
  if (!regimentOpen(ctx.read<TechnologyState>(TECHNOLOGY), power, kind)) return no('нужна наука');
  if (newest(ctx, power, REGIMENTS[kind].arm) !== kind) return no('вид устарел');
  if (!Number.isSafeInteger(count) || (count as number) < 1) return no('число не целое или меньше 1');
  if (peasantsOf(ctx, power) < (count as number)) return no('не хватает крестьян');
  const cost: Bundle = Object.fromEntries(Object.entries(REGIMENTS[kind].cost).map(([good, n]) => [good, n * (count as number)]));
  return has(ctx.read<StockState>(STOCK), power, cost) ? OK : no('не хватает материалов');
}

interface Muster {
  readonly order: Order;
  readonly kind: RegimentKind;
  readonly claim: string;
  /** Крестьянина на этот полк уже нет: материалов за него не просим. */
  readonly short: boolean;
}

/** Ш3: каждый полк хода — отдельная оплата; крестьяне достаются им по порядку приказов, после тех, кого уже попросили корабли (Щ3). Вызывать до фазы `delivery`: там крестьяне уходят. */
export function musters(orders: readonly Order[], ctx: ReadCtx & { readonly events: readonly GameEvent[] }): Muster[] {
  const taken: Record<PowerId, number> = {};
  return orders
    .filter((o) => o.order === 'enlist')
    .flatMap((order) => Array.from({ length: order.count as number }, () => order))
    .map((order, i) => {
      const n = (taken[order.power] = (taken[order.power] ?? 0) + 1);
      return { order, kind: order.kind as RegimentKind, claim: `${ARMY}:enlist:${i}`, short: n > peasantsOf(ctx, order.power) - crewAsked(ctx.events, order.power) };
    });
}

/** Номер больше всех живущих, как у отрядов. Имя решает приставка: полк мог сменить владельца. */
export function newRegiment(regiments: readonly DeepReadonly<Regiment>[], owner: string, kind: RegimentKind, province: ProvinceId): Regiment {
  const prefix = `${owner}-${kind}-`;
  const taken = regiments.filter((r) => r.id.startsWith(prefix)).map((r) => Number(r.id.slice(prefix.length)));
  return { id: `${prefix}${Math.max(0, ...taken) + 1}`, owner, kind, province, losses: 0, points: 0 };
}
