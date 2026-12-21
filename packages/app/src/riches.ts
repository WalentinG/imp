// Раздел «Богатство»: золото, алмазы и прочие богатства Нового Света — что приедет или приехало и сколько денег даст (Й34).
// Богатства продаются сами по своей цене (`RICHES`), поэтому сумма точная. DOM нет.
import { RICHES, isRich, type Bundle, type Good, type Rich } from '@imp/rules/content';
import type { Freight } from './freight.ts';

export interface RichRow {
  readonly good: Rich;
  /** Сколько приедет или приехало. */
  readonly n: number;
  readonly price: number;
  readonly money: number;
  /** Сколько выработано, но не доедет: нет пути, трюмов или перехвачено. */
  readonly lost: number;
}
export interface RichesSum {
  readonly rows: readonly RichRow[];
  readonly money: number;
  /** Сколько денег не дадут пропавшие богатства. */
  readonly lostMoney: number;
}

type Tally = Partial<Record<Good, number>>;
const addTo = (t: Tally, b: Bundle): Tally => {
  for (const [good, n] of Object.entries(b) as [Good, number][]) if (n) t[good] = (t[good] ?? 0) + n;
  return t;
};

/** Строка на богатство, дорогие первыми; богатств нет — null. */
export function richesOf(came: Bundle, lost: Bundle = {}): RichesSum | null {
  const goods = (Object.keys(RICHES) as Rich[]).filter((g) => (came[g] ?? 0) + (lost[g] ?? 0) > 0);
  if (!goods.length) return null;
  const rows = goods.map((good): RichRow => ({ good, n: came[good] ?? 0, price: RICHES[good], money: (came[good] ?? 0) * RICHES[good], lost: lost[good] ?? 0 }))
    .sort((a, b) => b.price - a.price);
  return { rows, money: rows.reduce((s, r) => s + r.money, 0), lostMoney: rows.reduce((s, r) => s + r.lost * r.price, 0) };
}

const richOnly = (t: Tally): Bundle => Object.fromEntries(Object.entries(t).filter(([good]) => isRich(good as Good)));
const lostOf = (f: Freight): Bundle => richOnly(f.lost.reduce<Tally>((t, l) => addTo(t, l.goods), {}));

/** До хода: по прогнозу перевозки — по суше и из портов. */
export const plannedRiches = (f: Freight): RichesSum | null =>
  richesOf(richOnly(f.ports.reduce<Tally>((t, p) => addTo(t, p.goods), addTo({}, f.land))), lostOf(f));

/** После хода: что приехало деньгами (`transport/riches`) и что пропало. */
export const shippedRiches = (f: Freight | null): RichesSum | null => (f ? richesOf(f.riches?.goods ?? {}, lostOf(f)) : null);
