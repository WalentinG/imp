// Улучшение полков: приказ `upgrade` (Ш12). Материалы — в фазе 0, новый вид — в фазе `production`.

import { OK, no, type DeepReadonly, type GameEvent, type Order, type PowerId, type Verdict } from '../../core/index.ts';
import { REGIMENTS, type Bundle, type Good, type RegimentKind } from '../../content/index.ts';
import type { ReadCtx } from '../../engine/index.ts';
import { STOCK, claim, granted, has, type StockState } from '../stock/api.ts';
import { ARMY, type ArmyState, type Regiment, type Upgraded } from './api.ts';
import { newest } from './enlist.ts';
import { assign, named } from './march.ts';

/** Ш12: цена нового вида без ткани. */
const costOf = (kind: RegimentKind): [Good, number][] => (Object.entries(REGIMENTS[kind].cost) as [Good, number][]).filter(([good]) => good !== 'cloth');
const target = (ctx: ReadCtx, power: PowerId, { kind }: DeepReadonly<Regiment>): RegimentKind => newest(ctx, power, REGIMENTS[kind].arm) ?? kind;
const claimId = (regiment: string): string => `${ARMY}:upgrade:${regiment}`;

/** { order: 'upgrade', regiments: ['portugal-pikemen-1'] } — до новейшего открытого вида своего рода. */
export function checkUpgrade(order: Order, ctx: ReadCtx): Verdict {
  const going = named(order, ctx);
  if (typeof going === 'string') return no(going);
  const kinds = going.map((r) => target(ctx, order.power, r));
  if (going.some((r, i) => r.kind === kinds[i])) return no('новее вида нет');
  const total: Partial<Record<Good, number>> = {};
  for (const [good, n] of kinds.flatMap(costOf)) total[good] = (total[good] ?? 0) + n;
  return has(ctx.read<StockState>(STOCK), order.power, total) ? OK : no('не хватает материалов');
}

/** Каждый полк оплачивается отдельно. */
export function payUpgrades(orders: readonly Order[], ctx: ReadCtx): GameEvent[] {
  const { regiments } = ctx.read<ArmyState>(ARMY);
  return assign(orders).upgrades.flatMap(({ power, names }) =>
    names.map((id) => claim(claimId(id), power, Object.fromEntries(costOf(target(ctx, power, regiments.find((r) => r.id === id)!))) as Bundle)),
  );
}

/** Меняет вид оплаченных полков; потери и имя остаются. `fallen` — кто пал в этот ход. */
export function upgrade(regiments: readonly Regiment[], orders: readonly Order[], ctx: ReadCtx & { readonly events: readonly GameEvent[] }, fallen: readonly string[]): { regiments: Regiment[]; events: GameEvent[] } {
  const events: GameEvent[] = [];
  const kinds = new Map<string, RegimentKind>();
  for (const { order, power, names } of assign(orders).upgrades)
    for (const id of names) {
      const regiment = regiments.find((r) => r.id === id);
      const reason = fallen.includes(power) ? 'держава пала' : !granted(ctx.events, claimId(id)) ? 'не хватило материалов' : regiment ? null : 'полк погиб';
      if (reason) {
        events.push({ type: 'army/orderDropped', data: { order, reason } });
        continue;
      }
      const kind = target(ctx, power, regiment!);
      kinds.set(id, kind);
      events.push({ type: 'army/upgraded', data: { power, regiment: id, kind } satisfies Upgraded });
    }
  return { regiments: regiments.map((r) => ({ ...r, kind: kinds.get(r.id) ?? r.kind })), events };
}
