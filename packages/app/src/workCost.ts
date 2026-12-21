// Сколько просят у склада работы отрядов из черновика: стройка тратит товар сразу при приказе, и склад показывает остаток. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import type { Bundle, Good } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { specOf } from './unitOrders.ts';

/** Г11–Г26: цены приказов отрядов державы — дорога, уровень, город, рельсы, порт, форт, покупка земли. */
export function worksCost(seen: Game, draft: Draft, me: PowerId): Bundle {
  const total: Partial<Record<Good, number>> = {};
  for (const o of draft) {
    if (o.power !== me || !o.unit) continue;
    for (const [good, n] of Object.entries(specOf(seen, o)?.cost ?? {}) as [Good, number][]) if (n) total[good] = (total[good] ?? 0) + n;
  }
  return total;
}
