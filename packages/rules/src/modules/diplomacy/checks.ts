// Проверка приказов дипломатии по состоянию на начало хода (раздел 7 свода).

import { OK, no, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { GIFTS, JOIN_RELATION, MISSION_COST, type Mission } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, minorsLeft, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, embassiesOpen, type TechnologyState } from '../technology/api.ts';
import { DIPLOMACY, missionOf, relationOf, type DiplomacyState } from './api.ts';

const own = (ctx: ReadCtx): DeepReadonly<DiplomacyState> => ctx.read<DiplomacyState>(DIPLOMACY);

/** Независимая малая страна на карте с таким именем. */
const known = (ctx: ReadCtx, minor: unknown): minor is string =>
  typeof minor === 'string' && minorsLeft(ctx.settings, ctx.read<PoliticsState>(POLITICS)).includes(minor);

const NO_MINOR = 'нет такой малой страны на карте';

const pays = (ctx: ReadCtx, order: Order, mission: Mission): Verdict =>
  has(ctx.read<StockState>(STOCK), order.power, MISSION_COST[mission]) ? OK : no('не хватает денег');

/** { order: 'consulate', minor: 'alba' } */
export function checkConsulate(order: Order, ctx: ReadCtx): Verdict {
  if (!known(ctx, order.minor)) return no(NO_MINOR);
  if (missionOf(own(ctx), order.power, order.minor)) return no('представительство уже есть');
  return pays(ctx, order, 'consulate');
}

/** { order: 'embassy', minor: 'alba' } */
export function checkEmbassy(order: Order, ctx: ReadCtx): Verdict {
  if (!known(ctx, order.minor)) return no(NO_MINOR);
  const mission = missionOf(own(ctx), order.power, order.minor);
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
    if (!known(ctx, minor)) return no(NO_MINOR);
    if (missionOf(own(ctx), order.power, minor) !== 'embassy') return no('нет посольства');
    if (!GIFTS.has(sum as number)) return no(`дарить можно ${[...GIFTS.keys()].map((n) => `$${n}`).join(', ')}`);
    total += sum as number;
  }
  return has(ctx.read<StockState>(STOCK), order.power, { money: total }) ? OK : no('не хватает денег');
}

/** А10, А11: { order: 'join', minor: 'alba' }. Считается по началу хода, поэтому принятый приказ исполнится всегда (А12). */
export function checkJoin(order: Order, ctx: ReadCtx): Verdict {
  const { power, minor } = order;
  if (!known(ctx, minor)) return no(NO_MINOR);
  if (missionOf(own(ctx), power, minor) !== 'embassy') return no('нет посольства');
  const mine = relationOf(own(ctx), power, minor);
  if (mine < JOIN_RELATION) return no(`отношения ${mine}, а нужно ${JOIN_RELATION}`);
  const rival = ctx.settings.powers.find((p) => p !== power && relationOf(own(ctx), p, minor) >= mine);
  return rival ? no(`у ${rival} отношения не хуже`) : OK;
}
