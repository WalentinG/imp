// Работа есть, но товара на неё нет: чего не хватит, кто даст и где отряд работал бы, будь товар (Г11, Г20). DOM нет.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import type { Good } from '@imp/rules/content';
import type { Draft } from './draft.ts';
import { leftOf } from './economyLimits.ts';
import { SHORT, needOf } from './shortage.ts';
import { specOf } from './unitOrders.ts';
import { word } from './words.ts';

/** Чего не хватит работе после приказов черновика: склад один на всех, а `check` смотрит приказ отдельно. Пусто — хватает. */
export function shortFor(seen: Game, draft: Draft, order: Order): string {
  const cost = Object.entries(specOf(seen, order)?.cost ?? {}) as [Good, number][];
  const left = draft.filter((o) => o.unit !== order.unit);
  const short = cost.filter(([good, n]) => leftOf(seen, left, order.power as PowerId, good) < n);
  return short.length ? `не хватает: ${short.map(([good, n]) => `${word('good', good)} ${n}`).join(', ')}` : '';
}

/** Чего не хватит и, если товар даст только рынок, — где купить: торговли у отряда нет, рынок — свой экран. Пусто — хватает. */
export function shortWhy(seen: Game, draft: Draft, order: Order): string {
  const short = shortFor(seen, draft, order);
  if (!short) return '';
  const need = needOf(seen, draft, order);
  const market = need.filter((l) => l.source === 'buy' && !l.coming);
  if (!market.length) return short;
  return `${short} — ${market.length === need.length ? '' : `${market.map((l) => word('good', l.good)).join(', ')} `}купить на «Рынке»`;
}

/** Работу держат только материалы: движок её разрешил или отказал из-за склада. */
export const stuck = (verdict: Verdict): boolean => verdict.ok || verdict.reason === SHORT;

/** Вся причина — одна нехватка («не хватает: …», «порт: не хватает: …»): что сказать словом перед значками товаров; причина другая — `null`. */
export function lackHead(why: string): string | null {
  if (!/^([^:.]+: )?не хватает: [^.]*$/.test(why)) return null;
  const before = why.split('не хватает:')[0]!.replace(/[:\s]+$/, '');
  return before ? `${before} — не хватает` : 'не хватает';
}
