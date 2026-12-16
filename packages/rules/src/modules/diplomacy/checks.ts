// Проверка приказов дипломатии по состоянию на начало хода (раздел 7 свода).

import { OK, no, type DeepReadonly, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { GIFTS, JOIN_RELATION, MISSION_COST, type Mission } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { CIVILIANS, hiddenFrom, type CiviliansState } from '../civilians/api.ts';
import { POLITICS, capitalOf, hostOf, minorsLeft, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, embassiesOpen, type TechnologyState } from '../technology/api.ts';
import { DIPLOMACY, atWar, missionOf, relationOf, type DiplomacyState } from './api.ts';

const own = (ctx: ReadCtx): DeepReadonly<DiplomacyState> => ctx.read<DiplomacyState>(DIPLOMACY);

/** Й14: пока держава не открыла столицу племени, дел с ним нет. */
const unknown = ({ board, settings, read }: ReadCtx, power: PowerId, minor: string): boolean =>
  hiddenFrom(board, settings, read<CiviliansState>(CIVILIANS), power).has(capitalOf(read<PoliticsState>(POLITICS), minor));

/** Почему с этой страной нельзя иметь дел; null — можно: она независима, на карте, не колония (Й40), её столица открыта (Й14), и войны с ней нет (Ю7). */
export function closed(ctx: ReadCtx, power: PowerId, minor: string): string | null {
  if (!minorsLeft(ctx.settings, ctx.read<PoliticsState>(POLITICS)).includes(minor)) return 'нет такой малой страны на карте';
  if (unknown(ctx, power, minor)) return 'столица племени не открыта';
  if (hostOf(ctx.read<PoliticsState>(POLITICS), minor) !== minor) return 'это колония'; // Й40
  return atWar(own(ctx), power, minor) ? 'идёт война' : null;
}

const pays = (ctx: ReadCtx, order: Order, mission: Mission): Verdict =>
  has(ctx.read<StockState>(STOCK), order.power, MISSION_COST[mission]) ? OK : no('не хватает денег');

/** { order: 'consulate', minor: 'alba' } */
export function checkConsulate(order: Order, ctx: ReadCtx): Verdict {
  const minor = order.minor as string;
  const shut = closed(ctx, order.power, minor);
  if (shut) return no(shut);
  if (missionOf(own(ctx), order.power, minor)) return no('представительство уже есть');
  return pays(ctx, order, 'consulate');
}

/** { order: 'embassy', minor: 'alba' } */
export function checkEmbassy(order: Order, ctx: ReadCtx): Verdict {
  const minor = order.minor as string;
  const shut = closed(ctx, order.power, minor);
  if (shut) return no(shut);
  const mission = missionOf(own(ctx), order.power, minor);
  if (!mission) return no('нет консульства');
  if (mission === 'embassy') return no('посольство уже есть');
  if (!embassiesOpen(ctx.read<TechnologyState>(TECHNOLOGY), order.power)) return no('нужна наука');
  return pays(ctx, order, 'embassy');
}

/** { order: 'aid', plan: { alba: 300 } } — план целиком; {} снимает всё. */
export function checkAid(order: Order, ctx: ReadCtx): Verdict {
  const { plan } = order;
  if (typeof plan !== 'object' || plan === null || Array.isArray(plan)) return no('нужен plan: страна → сколько долларов в ход');
  let total = 0;
  for (const [minor, sum] of Object.entries(plan as Record<string, unknown>)) {
    const shut = closed(ctx, order.power, minor);
    if (shut) return no(shut);
    if (missionOf(own(ctx), order.power, minor) !== 'embassy') return no('нет посольства');
    if (!GIFTS.has(sum as number)) return no(`дарить можно ${[...GIFTS.keys()].map((n) => `$${n}`).join(', ')}`);
    total += sum as number;
  }
  return has(ctx.read<StockState>(STOCK), order.power, { money: total }) ? OK : no('не хватает денег');
}

/** А10, А11: { order: 'join', minor: 'alba' }. Считается по началу хода, поэтому принятый приказ исполнится всегда (А12). */
export function checkJoin(order: Order, ctx: ReadCtx): Verdict {
  const { power } = order;
  const minor = order.minor as string;
  const shut = closed(ctx, power, minor);
  if (shut) return no(shut);
  if (missionOf(own(ctx), power, minor) !== 'embassy') return no('нет посольства');
  const mine = relationOf(own(ctx), power, minor);
  if (mine < JOIN_RELATION) return no(`отношения ${mine}, а нужно ${JOIN_RELATION}`);
  const rival = ctx.settings.powers.find((p) => p !== power && relationOf(own(ctx), p, minor) >= mine);
  return rival ? no(`у ${rival} отношения не хуже`) : OK;
}
