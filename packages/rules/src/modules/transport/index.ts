// transport — перевозка выработки на склад (П1–П12, К7) и материалов городов (Ж11–Ж14). Своего на карте не держит:
// дороги и порты принадлежат civilians, владельцы — politics. Здесь только трюмы
// и расчёт: что связано со столицей, каким путём и сколько довезли.
// Трюмы даёт флот: сколько их у державы в этот ход, объявляет navy (Щ12).

import type { GameEvent, PowerId } from '../../core/index.ts';
import type { Board, ProvinceId } from '../../board/index.ts';
import { GOODS, isGood, type Bundle, type Good } from '../../content/index.ts';
import { defineModule, type PhaseCtx } from '../../engine/index.ts';
import { no, OK, type DeepReadonly } from '../../core/index.ts';
import { CIVILIANS, yieldOf, type CiviliansState } from '../civilians/api.ts';
import { NAVY, heldIn, holdsOf, type NavyState } from '../navy/api.ts';
import { POLITICS, capitalOf, ifPlaying, playing, type PoliticsState } from '../politics/api.ts';
import { deposit } from '../stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../technology/api.ts';
import { TRANSPORT, links, portsOf, type Booking, type Shipment, type TransportState } from './api.ts';
import { townGoods } from './towns.ts';

type Tally = Partial<Record<Good, number>>;
const put = (tally: Tally, good: Good, n: number): void => {
  if (n > 0) tally[good] = (tally[good] ?? 0) + n;
};
/** Товары в порядке таблицы GOODS: так события и склад не зависят от порядка обхода клеток. */
const ordered = (tally: Tally): Bundle => Object.fromEntries(GOODS.filter((g) => tally[g]).map((g) => [g, tally[g]!]));

/** П9, П10: что из ждущего в портах влезает в трюмы. Трюм везёт 1 единицу за ход. */
function load(waiting: Tally, holds: number, split: Bundle | null): Tally {
  const loaded: Tally = {};
  if (split) {
    for (const good of GOODS) put(loaded, good, Math.min(waiting[good] ?? 0, split[good] ?? 0));
    return loaded;
  }
  for (let free = holds, moved = true; free > 0 && moved; ) {
    moved = false;
    for (const good of GOODS)
      if (free > 0 && (waiting[good] ?? 0) > (loaded[good] ?? 0)) {
        put(loaded, good, 1);
        free--;
        moved = true;
      }
  }
  return loaded;
}

/** Щ14: трюмов стало меньше, чем роздано приказом `holds`, — деление урезается с конца порядка товаров. */
function trimmed(split: Bundle | null, holds: number): Bundle | null {
  if (!split) return null;
  let over = Object.values(split).reduce((sum, n) => sum + (n ?? 0), 0) - holds;
  if (over <= 0) return split;
  const cut: Tally = { ...split };
  for (const good of [...GOODS].reverse()) {
    const part = Math.min(cut[good] ?? 0, over);
    if (part) cut[good] = cut[good]! - part;
    over -= part;
  }
  return cut;
}

function ship(board: Board, politics: DeepReadonly<PoliticsState>, land: DeepReadonly<CiviliansState>, science: DeepReadonly<TechnologyState>, power: PowerId, holds: number, split: Bundle | null): Shipment {
  const byLand: Tally = {};
  const waiting: Tally = {};
  const lost: Tally = {};
  const ways = links(board, politics, land, science, power);
  /** Ж12: что отдают клетки области, до деления трюмов. */
  const carried = new Map<ProvinceId, Tally>();
  for (const [cell, link] of ways) {
    const made = yieldOf(board, land, cell);
    if (!made) continue;
    // П5, П6: по суше бесплатно, сколько даёт её уровень; до лучшего уровня добирает вода.
    const dry = Math.min(made.amount, link.land);
    const wet = Math.min(made.amount, Math.max(link.land, link.water)) - dry;
    put(byLand, made.good, dry);
    put(waiting, made.good, wet);
    put(lost, made.good, made.amount - dry - wet);
    const { province } = board.cells[cell]!;
    if (!carried.has(province)) carried.set(province, {});
    put(carried.get(province)!, made.good, dry + wet);
  }
  for (const goods of townGoods(board, land, science, power, ways, carried)) {
    put(byLand, goods.good, goods.dry);
    put(waiting, goods.good, goods.wet);
    put(lost, goods.good, goods.lost);
  }
  // К7: море и клетка с рекой дают по 1 рыбе каждому порту рядом.
  const capital = capitalOf(politics, power);
  for (const port of portsOf(board, politics, land, power)) {
    const fish = [port, ...board.cells[port]!.neighbors].filter((n) => board.cells[n]!.terrain!.water || board.cells[n]!.river).length;
    put(port === capital ? byLand : waiting, 'fish', fish);
  }
  const byWater = load(waiting, holds, trimmed(split, holds));
  for (const good of GOODS) put(lost, good, (waiting[good] ?? 0) - (byWater[good] ?? 0));
  const holdsUsed = Object.values(byWater).reduce((sum, n) => sum + n, 0);
  return { power, byLand: ordered(byLand), byWater: ordered(byWater), lost: ordered(lost), holdsUsed };
}

/** П9: деление трюмов с учётом приказов `holds` этого хода. */
function splitNow(ctx: PhaseCtx<TransportState>): TransportState['split'] {
  const split = { ...ctx.self.split } as TransportState['split'];
  for (const order of ctx.orders) split[order.power] = order.split as Bundle | null;
  return split;
}

/** Перевозка хода по всем державам: по земле и дорогам на начало хода. */
function shipments(ctx: PhaseCtx<TransportState>, split: TransportState['split']): Shipment[] {
  const politics = ctx.read<PoliticsState>(POLITICS);
  const land = ctx.read<CiviliansState>(CIVILIANS);
  const science = ctx.read<TechnologyState>(TECHNOLOGY);
  return playing(ctx.board, ctx.settings, politics).map((power) => ship(ctx.board, politics, land, science, power, heldIn(ctx.events, power), split[power] ?? null));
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
      events: shipments(ctx, splitNow(ctx)).map((shipment) => ({ type: 'transport/booked', data: { power: shipment.power, holds: shipment.holdsUsed, shipment } satisfies Booking })),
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
        for (const good of GOODS) put(goods, good, (shipment.byLand[good] ?? 0) + (shipment.byWater[good] ?? 0));
        events.push({ type: 'transport/shipped', data: shipment }, deposit(power, ordered(goods)));
      }
      return { state: { split, used }, events };
    },
  },
});
