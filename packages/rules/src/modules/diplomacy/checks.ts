// Проверка приказов дипломатии по состоянию на начало хода (раздел 7 свода).

import { OK, no, type DeepReadonly, type Order, type Verdict } from '../../core/index.ts';
import { MISSION_COST, type Mission } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { POLITICS, minorsLeft, type PoliticsState } from '../politics/api.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, embassiesOpen, type TechnologyState } from '../technology/api.ts';
import { DIPLOMACY, missionOf, type DiplomacyState } from './api.ts';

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
