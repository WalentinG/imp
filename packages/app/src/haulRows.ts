// Строки экрана «Перевозка»: все товары, что вообще возят, и сколько каждого едет по суше, морем и ждёт в порту. Считает движок (`haul.ts`, `holdSplit.ts`); DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { FOODS, GOODS, NEW_WORLD_TOWN_RECIPES, RECIPES, SHIPS, TECHS, TOWN_RECIPES, isRich, type Good } from '@imp/rules/content';
import { CIVILIANS, type CiviliansState } from '@imp/rules/modules/civilians';
import { NAVY, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { plannedFreight } from './freight.ts';
import { haulOf } from './haul.ts';
import { haulPlan, holdSplitOf } from './holdSplit.ts';
import { science } from './researchOrders.ts';
import { closedGood, opensGood } from './stockShelf.ts';
import { techThat } from './techText.ts';
import { lotsOf, tradePlanOf } from './tradeOrders.ts';

/** Ж13, Й36: материалы, что делают улучшенные города. */
const TOWN_MADE = new Set<Good>([...TOWN_RECIPES, ...NEW_WORLD_TOWN_RECIPES].map((id) => RECIPES[id].output));
const MADE = new Set<Good>(Object.values(RECIPES).map((r) => r.output));
const food = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);
const raw = GOODS.filter((good) => good !== 'money' && !MADE.has(good) && !isRich(good));

/** Две колонки листа, места у товаров постоянные: еда и сырьё; материалы городов и богатства. Бумагу не возят — её делает только столица. */
export const HAUL_COLUMNS: readonly (readonly Good[])[] = [
  [...raw.filter(food), ...raw.filter((good) => !food(good))],
  [...GOODS.filter((good) => TOWN_MADE.has(good)), ...GOODS.filter(isRich)],
];

export interface HaulRow {
  readonly good: Good;
  /** Едет сама и бесплатно. */
  readonly land: number;
  /** Ждёт в портах, и сколько из этого везут трюмы. */
  readonly waiting: number;
  readonly loaded: number;
  /** Не доедет и до порта: нет дороги или мал уровень перевозки. */
  readonly stuck: number;
  /** Откуда плывёт или ждёт: область порта и сколько там. */
  readonly ports: readonly { readonly name: string; readonly n: number }[];
  /** Не возят совсем: что его откроет; пусто — просто нечего везти. */
  readonly opens: string;
}

/** Возят ли товар в этот ход: есть что везти хоть одним путём. */
export const moves = (row: HaulRow): boolean => row.land + row.waiting > 0;

/** Что откроет товар, которого нет: наука рецепта, «улучшение городов» у материалов, Новый Свет у богатств, пока там нет своей земли. */
function opensBy(seen: Game, me: PowerId, good: Good): string {
  if (isRich(good)) return Object.values((seen.state.modules[CIVILIANS] as CiviliansState).lots).includes(me) ? '' : 'Новый Свет';
  if (closedGood(seen.state.modules[TECHNOLOGY] as TechnologyState, me, good)) return opensGood(good) ?? '';
  const towns = science(seen, me).known.some((id) => TECHS[id].towns);
  return TOWN_MADE.has(good) && !towns ? techThat((t) => Boolean(t.towns)) ?? '' : '';
}

export function haulRows(seen: Game, draft: Draft, me: PowerId): Map<Good, HaulRow> {
  const plan = haulPlan(seen, draft, me);
  const freight = new Map(haulOf(seen, me, plan).goods.map((f) => [f.good, f]));
  const sea = new Map(holdSplitOf(seen, draft, me).rows.map((r) => [r.good, r]));
  // Весь груз портов: трюмов хватило бы на всё.
  const { ports } = plannedFreight(seen, me, { split: null, holds: Number.MAX_SAFE_INTEGER });
  return new Map(HAUL_COLUMNS.flat().map((good) => {
    const [f, s] = [freight.get(good), sea.get(good)];
    const [land, waiting, loaded] = [f?.land ?? 0, s?.waiting ?? 0, s?.loaded ?? 0];
    const stuck = Math.max(0, (f?.lost ?? 0) - (waiting - loaded));
    return [good, {
      good, land, waiting, loaded, stuck,
      ports: ports.flatMap((p) => (p.goods[good] ? [{ name: p.name, n: p.goods[good]! }] : [])),
      opens: land + waiting + stuck > 0 ? '' : opensBy(seen, me, good),
    }];
  }));
}

/** Трюмы хода: `all` дома = `haul` грузу + `trade` сделкам рынка + `free`; `short` — на сколько сделок не хватило; `sea` — трюмы кораблей вне дома и уходящих. */
export interface HoldUse {
  readonly all: number;
  readonly haul: number;
  readonly trade: number;
  readonly free: number;
  readonly short: number;
  readonly sea: number;
}

export function holdUse(seen: Game, draft: Draft, me: PowerId): HoldUse {
  const split = holdSplitOf(seen, draft, me);
  const asks = lotsOf(tradePlanOf(seen, draft, me));
  const trade = Math.min(asks, split.market);
  const fleet = (seen.state.modules[NAVY] as NavyState).ships.filter((s) => s.owner === me).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  return { all: split.holds, haul: split.used, trade, free: split.market - trade, short: asks - trade, sea: fleet - split.holds };
}
