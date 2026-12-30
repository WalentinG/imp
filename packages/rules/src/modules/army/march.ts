// Приказы полкам: переход `march` (Ш10) и атака `attack` (Ч1). Сами атаки считает campaign.ts.

import { OK, no, type DeepReadonly, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { borders, type ProvinceId } from '../../board/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { noWarWith, uncharted } from '../diplomacy/api.ts';
import { CIVILIANS, type CiviliansState } from '../civilians/api.ts';
import { NAVY, berthsAt, type NavyState } from '../navy/api.ts';
import { POLITICS, capitalOf, rulerOf, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from '../technology/api.ts';
import { ARMY, attackCost, isBroken, type ArmyState, type Regiment } from './api.ts';

/** Полки, названные в приказе; строка — причина отказа. */
export function named({ power, regiments: names }: Order, ctx: ReadCtx): DeepReadonly<Regiment>[] | string {
  if (!Array.isArray(names) || !names.length) return 'нужен regiments: список имён полков';
  const own = ctx.read<ArmyState>(ARMY).regiments.filter((r) => r.owner === power);
  const going = names.flatMap((id) => own.find((r) => r.id === id) ?? []);
  if (going.length < names.length) return 'нет такого полка';
  return new Set(names).size < names.length ? 'полк повторяется' : going;
}

/** { order: 'march', regiments: ['portugal-pikemen-1'], to: 2 } — полки и номер области: своей или своей колонии (Й41). */
export function checkMarch(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  if (typeof going === 'string') return no(going);
  const { power, to } = order;
  if (typeof to !== 'number' || rulerOf(ctx.read<PoliticsState>(POLITICS), to) !== power) return no('область не своя');
  return going.some((r) => r.province === to) ? no('полк уже там') : OK;
}

/** Щ43: в области есть порт державы; столица — порт. */
const hasPort = (ctx: ReadCtx, power: PowerId, province: ProvinceId): boolean =>
  [capitalOf(ctx.read<PoliticsState>(POLITICS), power), ...ctx.read<CiviliansState>(CIVILIANS).ports].some((cell) => ctx.board.cells[cell]!.province === province);

/** Щ42–Щ44: могут ли полки, которым по суше не дойти, атаковать через море. */
function checkSea(going: readonly DeepReadonly<Regiment>[], power: PowerId, to: ProvinceId, ctx: ReadCtx): Verdict {
  const aboard = going.filter((r) => !borders(ctx.board, r.province, to));
  if (!aboard.length) return OK;
  const berths = berthsAt(ctx.read<NavyState>(NAVY), power, to);
  if (!berths) return no('область не граничит');
  if (!aboard.every((r) => hasPort(ctx, power, r.province))) return no('в области полка нет порта');
  return aboard.length > berths ? no('не хватает трюмов') : OK;
}

/** { order: 'attack', regiments: ['portugal-bowmen-1'], to: 3 } */
export function checkAttack(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  if (typeof going === 'string') return no(going);
  if (going.some(isBroken)) return no('полк разбит');
  const { power } = order;
  const to = order.to as ProvinceId;
  if (typeof to !== 'number' || !ctx.board.provinces.has(to)) return no('нет такой области');
  if (uncharted(ctx, power, to)) return no('область не открыта'); // Й16
  const owner = ctx.read<PoliticsState>(POLITICS).owners[to] ?? null;
  if (rulerOf(ctx.read<PoliticsState>(POLITICS), to) === power) return no('область своя');
  const bySea = checkSea(going, power, to, ctx);
  if (!bySea.ok) return bySea;
  const friend = noWarWith(ctx, power, to, owner);
  if (friend) return no(`войны с ${friend} нет`);
  return has(ctx.read<StockState>(STOCK), power, { money: attackCost(ctx.read<TechnologyState>(TECHNOLOGY), power, going) }) ? OK : no('не хватает денег на атаку'); // Ч29
}

/** Приказ полкам, который состоится. */
export interface Task {
  readonly order: Order;
  readonly power: PowerId;
  readonly names: readonly string[];
}

/** Переход или атака. */
export interface Move extends Task {
  readonly to: ProvinceId;
}

/** У полка один приказ за ход: приказ, где хоть один полк уже занят, отменяется целиком. */
export function assign(orders: readonly Order[]): { marches: Move[]; attacks: Move[]; upgrades: Task[]; demobs: Task[]; dropped: Order[] } {
  const busy = new Set<string>();
  const marches: Move[] = [];
  const attacks: Move[] = [];
  const upgrades: Task[] = [];
  const demobs: Task[] = [];
  const dropped: Order[] = [];
  for (const order of orders.filter((o) => ['march', 'attack', 'upgrade', 'demob'].includes(o.order))) {
    const names = order.regiments as readonly string[];
    if (names.some((id) => busy.has(id))) dropped.push(order);
    else {
      for (const id of names) busy.add(id);
      const task: Task = { order, power: order.power, names };
      if (order.order === 'upgrade') upgrades.push(task);
      else if (order.order === 'demob') demobs.push(task);
      else (order.order === 'march' ? marches : attacks).push({ ...task, to: order.to as ProvinceId });
    }
  }
  return { marches, attacks, upgrades, demobs, dropped };
}
