// Приказ `trade` в черновике: план торговли целиком, один на державу. DOM здесь нет.
// Без приказа действует план, который помнит движок (Т3); план, равный ему, приказа не требует.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { NAVY, holdsOf, type NavyState } from '@imp/rules/modules/navy';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { TRADE, type Lots, type TradePlan, type TradeState } from '@imp/rules/modules/trade';
import { check, type Draft } from './draft.ts';
import { shelfOf } from './economyNeeds.ts';
import { holdSplitOf } from './holdSplit.ts';
import { closedGood, opensGood } from './stockShelf.ts';

/** Сторона плана: купить до скольких или продать сколько. */
export type Side = 'bids' | 'offers';
type Table = Readonly<Record<string, number>>;

export const trade = (seen: Game): TradeState => seen.state.modules[TRADE] as TradeState;

const kept = (seen: Game, me: PowerId): TradePlan => trade(seen).plans[me] ?? { bids: {}, offers: {} };
const given = (draft: Draft, me: PowerId): Order | undefined => draft.find((o) => o.power === me && o.order === 'trade');
const same = (a: Table, b: Table): boolean => Object.keys({ ...a, ...b }).every((key) => (a[key] ?? 0) === (b[key] ?? 0));

/** План торговли на этот ход: из черновика, а без приказа — тот, что помнит движок. */
export function tradePlanOf(seen: Game, draft: Draft, me: PowerId): TradePlan {
  const order = given(draft, me);
  return order ? { bids: { ...(order.bids as Lots) }, offers: { ...(order.offers as Lots) } } : kept(seen, me);
}

/** Сколько денег план торговли может взять на покупки: заявки целиком по нынешним ценам; движок может купить и меньше. */
export const bidsCost = (seen: Game, draft: Draft, me: PowerId): number =>
  Object.entries(tradePlanOf(seen, draft, me).bids).reduce((sum, [good, n]) => sum + (n ?? 0) * ((trade(seen).prices as Table)[good] ?? 0), 0);

/** Ф1, П10: трюмы для торговли — корабли дома без уходящих в море, без тех, что займёт перевозка этого хода (`holdSplit.ts`). */
export const freeHolds = (seen: Game, draft: Draft, me: PowerId): number => holdSplitOf(seen, draft, me).market;

/** Сколько трюмов просит план: каждая единица покупки и продажи — трюм (Ф2). */
export const lotsOf = (plan: TradePlan): number => [...Object.values(plan.bids), ...Object.values(plan.offers)].reduce((sum, n) => sum + n, 0);

/** Сколько этого движок ещё примет: план держится с прошлых ходов, а склад и трюмы с тех пор могли убыть. */
function most(seen: Game, me: PowerId, side: Side, good: string): number {
  const holds = holdsOf(seen.state.modules[NAVY] as NavyState, me);
  return side === 'bids' ? holds : Math.min(holds, (shelfOf(seen, me) as Table)[good] ?? 0);
}

/** Трюмы, что держат сделки хода: чего на складе уже нет, то трюма не занимает. */
export function heldLots(seen: Game, draft: Draft, me: PowerId): number {
  const { bids, offers } = tradePlanOf(seen, draft, me);
  const shelf = shelfOf(seen, me) as Table;
  return lotsOf({ bids, offers: Object.fromEntries(Object.entries(offers).map(([good, n]) => [good, Math.min(n, shelf[good] ?? 0)])) });
}

/** Приказ, каким он станет с числом `n` у товара: его и проверяет `check`. Нулей в плане нет, прочие товары урезаны до возможного: из-за одного лишнего движок отверг бы весь приказ. */
export function tradeWith(seen: Game, draft: Draft, me: PowerId, side: Side, good: string, n: number): Order {
  const plan = tradePlanOf(seen, draft, me);
  const lots = (of: Side): Lots => Object.fromEntries(Object.entries(side === of ? { ...plan[of], [good]: n } : plan[of])
    .map(([name, count]) => [name, side === of && name === good ? count : Math.min(count, most(seen, me, of, name))] as const).filter(([, count]) => count > 0));
  return { power: me, order: 'trade', bids: lots('bids'), offers: lots('offers') };
}

/** Черновик с новым числом: прежний приказ `trade` уходит. */
export function withLot(seen: Game, draft: Draft, me: PowerId, side: Side, good: string, n: number): Draft {
  const rest = draft.filter((o) => !(o.power === me && o.order === 'trade'));
  const next = tradeWith(seen, draft, me, side, good, n);
  const old = kept(seen, me);
  return same(next.bids as Table, old.bids as Table) && same(next.offers as Table, old.offers as Table) ? rest : [...rest, next];
}

/** Сделка с товаром одним числом: больше нуля — купить до стольких, меньше — продать столько. */
export function dealOf(seen: Game, draft: Draft, me: PowerId, good: string): number {
  const { bids, offers } = tradePlanOf(seen, draft, me);
  return ((bids as Table)[good] ?? 0) - ((offers as Table)[good] ?? 0);
}

/** Меньше ли эта сделка прежней, в ту же сторону. */
const smaller = (n: number, now: number): boolean => n * now >= 0 && Math.abs(n) < Math.abs(now);

/** Черновик с новой сделкой: покупка и продажа одного товара друг друга заменяют; убавленная становится сразу выполнимой. */
export function withDeal(seen: Game, draft: Draft, me: PowerId, good: string, n: number): Draft {
  const lot = (side: Side, count: number): number => Math.max(0, smaller(n, dealOf(seen, draft, me, good)) ? Math.min(count, most(seen, me, side, good)) : count);
  const [bid, offer] = [lot('bids', n), lot('offers', -n)];
  return withLot(seen, withLot(seen, draft, me, 'bids', good, bid), me, 'offers', good, offer);
}

/**
 * Можно ли поставить такую сделку и почему нет; убавить прежнюю можно всегда.
 * Сверх движка: все сделки вместе не больше свободных трюмов — иначе движок урежет их в ходе молча (Б1);
 * неизученное, как в «Хозяйстве» (`closedGood`), не купить — продать имеющееся можно.
 */
export function checkDeal(seen: Game, draft: Draft, me: PowerId, good: string, n: number): Verdict {
  const now = dealOf(seen, draft, me, good);
  if (n > Math.max(0, now) && closedGood(seen.state.modules[TECHNOLOGY] as TechnologyState, me, good)) return { ok: false, reason: `нужна наука «${opensGood(good)}»` };
  const next = withDeal(seen, draft, me, good, n);
  const order = given(next, me);
  if (!order || smaller(n, now)) return { ok: true };
  const free = freeHolds(seen, draft, me);
  if (Math.abs(n) > Math.abs(now) && (lotsOf(tradePlanOf(seen, next, me)) > free || dealOf(seen, next, me, good) !== n)) return { ok: false, reason: `заняты все свободные трюмы: ${free}` };
  return check(seen, order);
}
