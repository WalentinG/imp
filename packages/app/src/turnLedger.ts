// «Склад за ход» итога: товар за товаром — было, откуда пришло, куда ушло, стало. Считается по событиям склада, поэтому сходится до единицы.
// Здесь же, что мастерские взяли и что сделали. Деньги — в `turnMoney.ts`, богатства — в `riches.ts`: на складе они не лежат. DOM нет.
import type { GameEvent, PowerId } from '@imp/rules';
import { GOODS, RECIPES, cashed, isRich, type Bundle, type Good, type RecipeId } from '@imp/rules/content';

/** Откуда пришло и куда ушло — столбцы таблицы по порядку. */
export const WAYS = ['hauled', 'bought', 'made', 'prize', 'used', 'built', 'eaten', 'sold'] as const;
export type Way = (typeof WAYS)[number];
/** Приход; остальное — расход. */
export const INCOME: ReadonlySet<Way> = new Set(['hauled', 'bought', 'made', 'prize']);

export interface LedgerRow {
  readonly good: Good;
  readonly was: number;
  readonly now: number;
  readonly by: Readonly<Partial<Record<Way, number>>>;
}
export interface Ledger {
  /** Товары, которых в этот ход прибыло или убыло. */
  readonly rows: readonly LedgerRow[];
  /** Столбцы, где есть хоть одно число. */
  readonly ways: readonly Way[];
  /** Лежало и лежит: ход их не тронул. */
  readonly still: readonly { readonly good: Good; readonly n: number }[];
}

type Data = Record<string, any>; // данные событий описаны в api модулей; здесь читаются только названные поля

/** Куда ушло списанное складом — по имени заявки `модуль:что:…`. */
function spentOn(id: string): Way {
  const [module, what] = id.split(':');
  if (what === 'food') return 'eaten';
  if (module === 'trade' || module === 'credit') return 'sold';
  return module === 'industry' && what === 'produce' ? 'used' : 'built';
}

/** `shelf` — склад после хода: «было» получается из него и движения. */
export function ledgerOf(events: readonly GameEvent[], me: PowerId, shelf: Readonly<Record<string, number>>): Ledger {
  const sums = new Map<Good, Partial<Record<Way, number>>>();
  const put = (way: Way, goods: Bundle = {}, sign = 1): void => {
    for (const [good, n] of Object.entries(goods) as [Good, number][]) {
      if (!n || good === 'money' || isRich(good)) continue;
      const row = sums.get(good) ?? {};
      row[way] = (row[way] ?? 0) + sign * n;
      sums.set(good, row);
    }
  };
  for (const { type, data } of events) {
    const d = (data ?? {}) as Data;
    if (type === 'navy/caught' && d.hunter === me) put('prize', cashed(d.prize ?? {}).goods);
    if (d.power !== me) continue;
    if (type === 'stock/spent') put(spentOn(String(d.id)), d.cost);
    else if (type === 'transport/shipped') (put('hauled', d.byLand), put('hauled', d.byWater));
    else if (type === 'industry/produced') put('made', d.goods);
    // Купленное — весь остальной приход склада: перехваченное врагом в нём уже не числится.
    else if (type === 'stock/received') put('bought', d.goods);
  }
  for (const row of sums.values()) row.bought = (row.bought ?? 0) - (row.hauled ?? 0) - (row.made ?? 0) - (row.prize ?? 0);
  const rows = GOODS.filter((good) => sums.has(good)).map((good): LedgerRow => {
    const by = Object.fromEntries(Object.entries(sums.get(good)!).filter(([, n]) => n)) as LedgerRow['by'];
    const now = shelf[good] ?? 0;
    return { good, by, now, was: WAYS.reduce((n, way) => n - (INCOME.has(way) ? 1 : -1) * (by[way] ?? 0), now) };
  }).filter((row) => Object.keys(row.by).length);
  const moved = new Set(rows.map((r) => r.good));
  return {
    rows,
    ways: WAYS.filter((way) => rows.some((r) => r.by[way])),
    still: GOODS.filter((good) => good !== 'money' && !moved.has(good) && (shelf[good] ?? 0) > 0).map((good) => ({ good, n: shelf[good]! })),
  };
}

export interface Craft {
  readonly recipe: RecipeId;
  readonly from: Bundle;
  readonly to: Bundle;
}

/** Что мастерские сделали и что на это ушло: только то, на что склад дал сырьё. */
export function craftsOf(events: readonly GameEvent[], me: PowerId): Craft[] {
  const paid = new Map(events.filter((e) => e.type === 'stock/spent').map((e) => [(e.data as Data).id as string, (e.data as Data).cost as Bundle]));
  return events.filter((e) => e.type === 'industry/started' && (e.data as Data).power === me && paid.has((e.data as Data).claim)).map((e) => {
    const { recipe, count, claim } = e.data as { recipe: RecipeId; count: number; claim: string };
    return { recipe, from: paid.get(claim)!, to: { [RECIPES[recipe].output]: count } };
  });
}
