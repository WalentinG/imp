// Трюм один на всё: занятый сделкой рынка груза не везёт (П10, Ф2). Сколько трюмов можно дать товару и деление поровну между оставшимися. DOM нет.
import type { Game, PowerId, Verdict } from '@imp/rules';
import type { Good } from '@imp/rules/content';
import { check, type Draft } from './draft.ts';
import { forecast } from './haul.ts';
import { holdSplitOf, holdsWith, withOrder } from './holdSplit.ts';
import { heldLots } from './tradeOrders.ts';

/** Трюмы дома, не занятые ни грузом, ни сделками рынка. */
export const emptyHolds = (seen: Game, draft: Draft, me: PowerId): number => Math.max(0, holdSplitOf(seen, draft, me).market - heldLots(seen, draft, me));

/** «Авто»: поровну между товарами портов. Делит движок; хватает не на всё — сделкам рынка оставляем их трюмы, поровну идёт остальное. */
export function evenHolds(seen: Game, draft: Draft, me: PowerId): Draft {
  const auto = withOrder(seen, draft, me, { power: me, order: 'holds', split: null });
  const { holds, market } = holdSplitOf(seen, auto, me);
  const held = heldLots(seen, draft, me);
  if (held <= market) return auto;
  return withOrder(seen, draft, me, { power: me, order: 'holds', split: { ...forecast(seen, me, null, Math.max(0, holds - held)).shipment.byWater } });
}

/** Трюмы уже поделены так, как поделило бы «Авто». */
export function isEven(seen: Game, draft: Draft, me: PowerId): boolean {
  const [now, even] = [holdSplitOf(seen, draft, me), holdSplitOf(seen, evenHolds(seen, draft, me), me)];
  return !now.own || (even.own && even.used === now.used && even.rows.every((row) => now.rows.find((r) => r.good === row.good)?.loaded === row.loaded));
}

/** Можно ли дать товару `n` трюмов: убавить можно всегда; прибавить — пока есть свободный трюм дома и товар в порту; решает `check` движка. */
export function checkHold(seen: Game, draft: Draft, me: PowerId, good: Good, n: number): Verdict {
  const now = holdSplitOf(seen, draft, me);
  const row = now.rows.find((r) => r.good === good);
  const was = row?.loaded ?? 0;
  if (n < 0) return { ok: false, reason: 'меньше нуля нельзя' };
  if (n <= was) return check(seen, holdsWith(seen, draft, me, good, n));
  if (now.holds === 0) return { ok: false, reason: now.away ? 'корабли в море — трюмов дома нет' : 'кораблей нет — трюмов нет' };
  if (n > (row?.waiting ?? 0)) return { ok: false, reason: 'больше в портах не ждёт' };
  if (n - was > now.market) return { ok: false, reason: 'все трюмы дома уже везут' };
  if (n - was > emptyHolds(seen, draft, me)) return { ok: false, reason: 'остальные трюмы заняты торговлей' };
  return check(seen, holdsWith(seen, draft, me, good, n));
}
