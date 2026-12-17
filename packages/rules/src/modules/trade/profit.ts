// Прибыль с купленной земли: доля выручки чужой страны за сырьё с клеток державы (Й31, Й35, Й51).

import type { GameEvent } from '../../core/index.ts';
import { COLONY_RELATION, PROFIT_SHARE, type TradeGood } from '../../content/index.ts';
import type { PhaseCtx } from '../../engine/index.ts';
import { DIPLOMACY, atWar, relationOf, type DiplomacyState } from '../diplomacy/api.ts';
import { POLITICS, hostOf, minorsLeft, playing, type PoliticsState } from '../politics/api.ts';
import { deposit } from '../stock/api.ts';
import { dealsIn, type Profit, type TradeState } from './api.ts';
import { harvest } from './minors.ts';

/** Й31: прибыль с `units` единиц по `price`: половина выручки и ещё по полпроцента за каждую единицу отношений, вниз один раз. */
export const profitOf = (units: number, price: number, relation: number): number =>
  Math.floor((units * price * Math.min(200, 2 * PROFIT_SHARE + relation)) / 200);

/** Прибыль хода по державам и странам. Земля и наука с торгов не менялись, поэтому урожай тот же, что был на продаже. */
export function profits(ctx: PhaseCtx<TradeState>): GameEvent[] {
  const { board, settings, events, read } = ctx;
  const politics = read<PoliticsState>(POLITICS);
  const diplomacy = read<DiplomacyState>(DIPLOMACY);
  const deals = dealsIn(events);
  const out: GameEvent[] = [];
  for (const country of minorsLeft(settings, politics)) {
    const book = deals.filter((d) => d.seller === country);
    if (!book.length) continue;
    const { sells, shares } = harvest(ctx, country);
    for (const power of playing(board, settings, politics)) {
      if (atWar(diplomacy, power, country)) continue; // Й51
      const relation = hostOf(politics, country) === power ? COLONY_RELATION : relationOf(diplomacy, power, country);
      let money = 0;
      for (const [good, mine] of Object.entries(shares[power] ?? {}) as [TradeGood, number][]) {
        const sold = book.filter((d) => d.good === good);
        // Продано меньше, чем выставлено, — доля державы в проданном та же, что в выставленном, вниз до целого.
        const units = Math.floor((mine * sold.reduce((sum, d) => sum + d.count, 0)) / sells[good]!);
        if (units) money += profitOf(units, sold[0]!.price, relation);
      }
      if (money) out.push({ type: 'trade/profit', data: { power, country, money } satisfies Profit }, deposit(power, { money }));
    }
  }
  return out;
}
