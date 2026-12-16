// transport — перевозка выработки на склад (П1–П12, К7) и материалов городов (Ж11–Ж14). Своего на карте не держит:
// дороги и порты принадлежат civilians, владельцы — politics. Здесь только трюмы
// и расчёт: что связано со столицей, каким путём и сколько довезли.
// Сам груз считает cargo.ts. Трюмы даёт флот: сколько их у державы в этот ход, объявляет navy (Щ12).

import type { GameEvent, PowerId } from '../../core/index.ts';
import { GOODS, cashed, isGood, type Bundle } from '../../content/index.ts';
import { defineModule, type PhaseCtx } from '../../engine/index.ts';
import { no, OK } from '../../core/index.ts';
import { CIVILIANS, type CiviliansState } from '../civilians/api.ts';
import { NAVY, caughtFrom, heldIn, holdsOf, type NavyState } from '../navy/api.ts';
import { POLITICS, ifPlaying, playing, type PoliticsState } from '../politics/api.ts';
import { deposit } from '../stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../technology/api.ts';
import { TRANSPORT, type Booking, type Riches, type Shipment, type TransportState } from './api.ts';
import { ordered, put, ship, type Load, type Tally } from './cargo.ts';

/** П9: деление трюмов с учётом приказов `holds` этого хода. */
function splitNow(ctx: PhaseCtx<TransportState>): TransportState['split'] {
  const split = { ...ctx.self.split } as TransportState['split'];
  for (const order of ctx.orders) split[order.power] = order.split as Bundle | null;
  return split;
}

/** Перевозка хода по всем державам: по земле и дорогам на начало хода. */
function shipments(ctx: PhaseCtx<TransportState>, split: TransportState['split']): Load[] {
  const politics = ctx.read<PoliticsState>(POLITICS);
  const land = ctx.read<CiviliansState>(CIVILIANS);
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  return playing(ctx.board, ctx.settings, politics).map((power) => ship(ctx.board, ctx.settings, politics, land, science, power, heldIn(ctx.events, power), split[power] ?? null));
}

/** Что приехало, ложится на склад, а богатства — сразу деньгами (Й34). */
function arrived(power: PowerId, cargo: Tally): GameEvent[] {
  const { riches, money, goods } = cashed(ordered(cargo));
  if (!money) return [deposit(power, goods)];
  return [{ type: 'transport/riches', data: { power, goods: riches, money } satisfies Riches }, deposit(power, { ...goods, money })];
}

export const transport = defineModule<TransportState>({
  id: TRANSPORT,

  init: ({ settings }) => {
    const each = <T>(value: T): Record<PowerId, T> => Object.fromEntries(settings.powers.map((p) => [p, value]));
    return { split: each(null), used: each(0) };
  },

  orders: ifPlaying({
    /** { order: 'holds', split: { grain: 2, fish: 1 } }; split: null — вернуть деление движку. */
    holds: (order, ctx) => {
      if (order.split === null) return OK;
      if (typeof order.split !== 'object') return no('нужно split: товар → число трюмов');
      let sum = 0;
      for (const [good, n] of Object.entries(order.split as object)) {
        if (!isGood(good)) return no(`нет товара ${good}`);
        if (!Number.isInteger(n) || n < 0) return no(`число трюмов для ${good}: ${n}`);
        sum += n;
      }
      const holds = holdsOf(ctx.read<NavyState>(NAVY), order.power);
      return sum > holds ? no(`трюмов всего ${holds}, а роздано ${sum}`) : OK;
    },
  }),

  phases: {
    // Ф1: торговле нужно знать занятые трюмы раньше, чем перевозка пройдёт.
    orders: (ctx) => ({
      events: shipments(ctx, splitNow(ctx)).map(({ shipment, ports }) => ({ type: 'transport/booked', data: { power: shipment.power, holds: shipment.holdsUsed, shipment, ports } satisfies Booking })),
    }),

    delivery: (ctx) => {
      const split = splitNow(ctx);
      const used = { ...ctx.self.used } as TransportState['used'];
      const powers = playing(ctx.board, ctx.settings, ctx.read<PoliticsState>(POLITICS));
      const events: GameEvent[] = [];
      for (const { type, data } of ctx.events) {
        if (type !== 'transport/booked') continue;
        const { power, shipment } = data as Booking;
        if (!powers.includes(power)) continue; // Э7: пала в этот ход
        used[power] = shipment.holdsUsed;
        const goods: Tally = {};
        const caught = caughtFrom(ctx.events, power, 'transport'); // Щ38
        const byWater: Tally = {};
        for (const good of GOODS) {
          put(byWater, good, (shipment.byWater[good] ?? 0) - (caught[good] ?? 0));
          put(goods, good, (shipment.byLand[good] ?? 0) + (byWater[good] ?? 0));
        }
        events.push({ type: 'transport/shipped', data: { ...shipment, byWater } satisfies Shipment }, ...arrived(power, goods));
      }
      return { state: { split, used }, events };
    },
  },
});
