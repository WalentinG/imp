// Проверка приказа research по состоянию на начало хода (раздел 7 свода; Й46–Й49).

import { OK, no, type Order, type Verdict } from '../../core/index.ts';
import { MAX_PAYMENT, TECHS } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { STOCK, has, type StockState } from '../stock/api.ts';
import { TECHNOLOGY, type TechnologyState } from './api.ts';
import { needsHere, techHere, unfound } from './newWorld.ts';
import { placesOf, projectOf } from './progress.ts';

/** { order: 'research', plan: { sawMill: 40 } } — наука → сколько долларов в ход; {} — снять всё. */
export function checkResearch(order: Order, ctx: ReadCtx): Verdict {
  const { plan } = order;
  if (typeof plan !== 'object' || plan === null || Array.isArray(plan)) return no('нужен plan: наука → сколько долларов в ход');
  const all = ctx.read<TechnologyState>(TECHNOLOGY);
  const science = all[order.power]!;
  const entries = Object.entries(plan as Record<string, unknown>);
  let total = 0;
  for (const [id, money] of entries) {
    if (!techHere(ctx.settings, id)) return no(`нет науки ${id}`);
    if (science.known.includes(id)) return no(`наука ${id} уже известна`);
    const missing = needsHere(ctx.settings, id).find((need) => !science.known.includes(need));
    if (missing) return no(`для ${id} сначала нужна наука ${missing}`);
    const goods = unfound(ctx, order.power, id);
    if (goods) return no(`для ${id} сначала нужно найти в Новом Свете: ${goods.join(' или ')}`);
    if (!Number.isSafeInteger(money) || (money as number) < 0) return no(`число для ${id} не целое или меньше нуля`);
    if ((money as number) * 100 > TECHS[id].price * MAX_PAYMENT) return no(`на ${id} больше десятой части цены за ход`);
    total += projectOf(all, order.power, id, money as number, ctx.turn).pay;
  }
  if (entries.length > placesOf(science.known)) return no('проектов больше, чем мест');
  return has(ctx.read<StockState>(STOCK), order.power, { money: total }) ? OK : no('не хватает денег');
}
