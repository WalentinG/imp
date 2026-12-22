// Подсказки «Рынка»: «Мало» — чего не хватает мастерским и найму, «Дорого» — что из имеющегося выгодно продать сейчас. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { RECIPES, RECIPE_IDS, START_PRICE, TRADE_GOODS, WORKERS, WORKER_LEVELS, isTradeGood, type Good, type TradeGood } from '@imp/rules/content';
import { TECHNOLOGY, recipeOpen, type TechnologyState } from '@imp/rules/modules/technology';
import type { Draft } from './draft.ts';
import { GROUPS } from './economyKinds.ts';
import { leftOf, priceOf } from './economyLimits.ts';
import { planOf } from './economyOrders.ts';
import { arriving, haulOf } from './haul.ts';
import { haulPlan } from './holdSplit.ts';
import { closedGood } from './stockShelf.ts';
import { dealOf, trade } from './tradeOrders.ts';
import { word } from './words.ts';

export interface Lacking {
  readonly good: TradeGood;
  /** Сколько будет к следующему ходу: остаток после приказов, привоз, свои изделия и покупки. */
  readonly have: number;
  /** Сколько нужно на одно дело — самое скромное из тех, что стоят. */
  readonly need: number;
  /** Что это за дело, словами. */
  readonly use: string;
}

export interface Dear {
  readonly good: TradeGood;
  readonly price: number;
  /** Сколько свободно после всех приказов хода. */
  readonly left: number;
}

interface Use {
  readonly name: string;
  readonly cost: Readonly<Record<string, number>>;
  readonly shop: boolean;
}

const WORDS = { units: 'unit', regiments: 'regiment', ships: 'ship' } as const;

/** Всё, что держава уже умеет делать и нанимать: открытые мастерские, новейшие открытые виды, рабочие. */
function uses(seen: Game, me: PowerId): Use[] {
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const shops = RECIPE_IDS.filter((id) => recipeOpen(science, me, id)).map((id) => ({ name: word('recipe', id), cost: RECIPES[id].input, shop: true }));
  const hired = Object.values(GROUPS).flatMap((group) => group.kinds(seen, me).filter((kind) => kind.tech === null)
    .map((kind) => ({ name: word(WORDS[group.art], kind.of), cost: priceOf({ order: group.order, of: kind.of }), shop: false })));
  const workers = WORKER_LEVELS.map((level) => ({ name: word('worker', level), cost: WORKERS[level].cost, shop: false }));
  return [...shops, ...hired, ...workers];
}

/** Чего не хватает хотя бы на одно дело: сперва то, без чего стоят мастерские, потом — что держит больше дел. Неизученного здесь нет: его не купить; того, что игрок сам продаёт, — тоже. */
export function lacking(seen: Game, draft: Draft, me: PowerId): Lacking[] {
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const [all, haul, made] = [uses(seen, me), haulOf(seen, me, haulPlan(seen, draft, me)), planOf(seen, draft, me)];
  const own = (good: Good): number => RECIPE_IDS.reduce((sum, id) => sum + (RECIPES[id].output === good ? (made[id] ?? 0) : 0), 0);
  return TRADE_GOODS.filter((good) => !closedGood(science, me, good) && dealOf(seen, draft, me, good) >= 0).flatMap((good) => {
    const have = Math.max(0, leftOf(seen, draft, me, good)) + arriving(haul, good) + own(good) + Math.max(0, dealOf(seen, draft, me, good));
    const held = all.filter((use) => (use.cost[good] ?? 0) > have);
    if (!held.length) return [];
    const least = held.reduce((a, b) => (Number(b.shop) - Number(a.shop) || a.cost[good]! - b.cost[good]!) > 0 ? b : a);
    return [{ good, have, need: least.cost[good]!, use: least.name, rank: (least.shop ? 1000 : 0) + held.length }];
  }).sort((a, b) => b.rank - a.rank).map(({ rank: _, ...row }) => row);
}

/** Что продать: есть свободное, цена выше обычной, самим не нужно. Первым — что дороже против своей обычной цены. */
export function dear(seen: Game, draft: Draft, me: PowerId): Dear[] {
  const { prices } = trade(seen);
  const short = new Set(lacking(seen, draft, me).map((row) => row.good));
  return TRADE_GOODS.filter(isTradeGood).map((good) => ({ good, price: prices[good], left: leftOf(seen, draft, me, good) }))
    .filter(({ good, price, left }) => left > 0 && price > START_PRICE[good] && !short.has(good) && dealOf(seen, draft, me, good) <= 0)
    .sort((a, b) => b.price / START_PRICE[b.good] - a.price / START_PRICE[a.good] || b.price - a.price);
}
