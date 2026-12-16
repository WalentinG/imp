// Ь26: остаток разницы закрывает стартовый склад.
import { START_STOCK, type Bundle } from '@imp/rules/content';
import type { Report } from './price.ts';

/** За каждый процент, на который держава дешевле самой дорогой, — столько процентов склада. */
const RATE = 5;
const MOST = 50;

/** Прибавка к складу по державам, до целых; кому не положено ничего, того в ответе нет. */
export function extraStock({ powers }: Report): Record<string, Bundle> {
  const top = Math.max(...Object.values(powers).map(({ total }) => total));
  return Object.fromEntries(Object.entries(powers).flatMap(([name, { total }]) => {
    const percent = Math.min(MOST, RATE * 100 * (1 - total / top));
    const more = Object.entries(START_STOCK).map(([good, n]) => [good, Math.round((n * percent) / 100)] as const).filter(([, n]) => n > 0);
    return more.length ? [[name, Object.fromEntries(more)]] : [];
  }));
}
