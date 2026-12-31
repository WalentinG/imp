// Кому еда в последнюю очередь: приказ `ration` (Ш16). Рабочих в нём нет: без еды они умирают сразу (Е5), поэтому едят первыми.

import { OK, no, type GameEvent, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import type { ArmyState, Ration } from './api.ts';

/** { order: 'ration', last: ['portugal-pikemen-1', 'portugal-carrack-1'] } — свои полки и корабли, на один ход. */
export function checkRation({ power, last }: Order, ctx: ReadCtx): Verdict {
  if (!Array.isArray(last) || !last.length) return no('никто не назван');
  if (new Set(last).size < last.length) return no('назван дважды');
  const all = [...ctx.read<ArmyState>('army').regiments, ...ctx.read<{ ships: { id: string; owner: PowerId }[] }>('navy').ships];
  return last.every((id) => all.some((f) => f.id === id && f.owner === power)) ? OK : no('нет такого полка или корабля');
}

/** Фаза 0: приказ объявляют событием, чтобы его прочёл и `navy`. */
export const rations = (orders: readonly Order[]): GameEvent[] =>
  orders.filter((o) => o.order === 'ration').map(({ power, last }) => ({ type: 'army/ration', data: { power, last: last as string[] } satisfies Ration }));
