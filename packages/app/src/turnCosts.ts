// Что ход берёт со склада помимо «Хозяйства»: наука, рынок, переделка войск, дипломатия. Всё, что запланировано, отнимается сразу — игрок видит остаток. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { SHIPS, type Bundle, type Good, type RegimentKind, type ShipKind } from '@imp/rules/content';
import { ARMY, attackCost, type ArmyState } from '@imp/rules/modules/army';
import { TECHNOLOGY, type TechnologyState } from '@imp/rules/modules/technology';
import { regimentTarget, upgradeCost } from './bookRows.ts';
import { countrySpending } from './countryOrders.ts';
import type { Draft } from './draft.ts';
import { studyCost } from './researchOrders.ts';
import { bidsCost, tradePlanOf } from './tradeOrders.ts';
import { worksCost } from './workCost.ts';

type Tally = Partial<Record<Good, number>>;
const add = (to: Tally, cost: Bundle | Readonly<Record<string, number>>, times = 1): void => {
  for (const [good, n] of Object.entries(cost) as [Good, number][]) if (n * times) to[good] = (to[good] ?? 0) + n * times;
};

/** Ч29: сколько спишут за атаку этими полками. */
export const attackPrice = (seen: Game, me: PowerId, list: readonly { readonly kind: RegimentKind }[]): number => attackCost(seen.state.modules[TECHNOLOGY] as TechnologyState, me, list);

/**
 * У3: вклады плана науки (и тот, что помнит движок); Ф2: деньги на покупки и товар на продажу; Щ9 и переделка полков;
 * представительства и помощь; работы отрядов на карте; Ч29: плата за атаки.
 */
export function turnCosts(seen: Game, draft: Draft, me: PowerId): Bundle {
  const total: Tally = {};
  const study = studyCost(seen, draft, me);
  add(total, { money: study + bidsCost(seen, draft, me) + countrySpending(seen, draft, me) });
  add(total, tradePlanOf(seen, draft, me).offers as Readonly<Record<string, number>>);
  const regiments = (seen.state.modules[ARMY] as ArmyState).regiments;
  for (const o of draft) {
    if (o.power !== me) continue;
    if (o.order === 'attack' && Array.isArray(o.regiments)) add(total, { money: attackPrice(seen, me, regiments.filter((r) => (o.regiments as string[]).includes(r.id))) });
    if (o.order === 'refit' && Array.isArray(o.ships)) add(total, SHIPS[o.kind as ShipKind].cost, o.ships.length);
    if (o.order === 'upgrade' && Array.isArray(o.regiments))
      for (const r of regiments.filter((r) => (o.regiments as string[]).includes(r.id))) add(total, upgradeCost(regimentTarget(seen, me, r.kind)));
  }
  add(total, worksCost(seen, draft, me));
  return total;
}
