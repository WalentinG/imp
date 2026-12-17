// Приказ `trade` в черновике: план торговли целиком, один на державу. DOM здесь нет.
// Без приказа действует план, который помнит движок (Т3); план, равный ему, приказа не требует.
import type { Game, Order, PowerId, Verdict } from '@imp/rules';
import { TRADE, type Lots, type TradePlan, type TradeState } from '@imp/rules/modules/trade';
import { check, type Draft } from './draft.ts';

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

/** Приказ, каким он станет с числом `n` у товара: его и проверяет `check`. Нулей в плане нет. */
export function tradeWith(seen: Game, draft: Draft, me: PowerId, side: Side, good: string, n: number): Order {
  const plan = tradePlanOf(seen, draft, me);
  const set = (from: Lots): Lots => Object.fromEntries(Object.entries({ ...from, [good]: n }).filter(([, count]) => count > 0));
  return { power: me, order: 'trade', bids: side === 'bids' ? set(plan.bids) : plan.bids, offers: side === 'offers' ? set(plan.offers) : plan.offers };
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

/** Черновик с новой сделкой: покупка и продажа одного товара друг друга заменяют. */
export const withDeal = (seen: Game, draft: Draft, me: PowerId, good: string, n: number): Draft =>
  withLot(seen, withLot(seen, draft, me, 'bids', good, Math.max(n, 0)), me, 'offers', good, Math.max(-n, 0));

/** Можно ли поставить такую сделку и почему нет; убавить прежнюю можно всегда. */
export function checkDeal(seen: Game, draft: Draft, me: PowerId, good: string, n: number): Verdict {
  const now = dealOf(seen, draft, me, good);
  const order = given(withDeal(seen, draft, me, good, n), me);
  return !order || (n * now >= 0 && Math.abs(n) < Math.abs(now)) ? { ok: true } : check(seen, order);
}
