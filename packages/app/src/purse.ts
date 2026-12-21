// Казна наверху экрана: казна за вычетом всего, что уже запланировано на ход, и выручка продаж хода.
// Одна правда на верх экрана (`gameScreen.ts`) и на итог хода: там сказано, почему число на карте другое. DOM нет.
import type { Game, PowerId } from '@imp/rules';
import { countrySpending } from './countryOrders.ts';
import type { Draft } from './draft.ts';
import { shelfOf, spending } from './economyNeeds.ts';
import { salesIncome } from './quickSale.ts';
import { researchPlanOf } from './researchOrders.ts';
import { bidsCost } from './tradeOrders.ts';

/** Что вычтено из казны заранее: наука, заявки рынка, «Страны» и прочее (работы, найм). */
export type Held = 'science' | 'market' | 'countries' | 'other';

export interface Purse {
  /** Казна движка. */
  readonly treasury: number;
  /** Что видно наверху: казна без всего, что запланировано. */
  readonly money: number;
  /** Выручка плана продаж по нынешним ценам: «+n» рядом. */
  readonly income: number;
  /** Из чего складывается разница, крупное первым; нулевых нет. */
  readonly held: readonly { readonly key: Held; readonly n: number }[];
}

export function purseOf(seen: Game, draft: Draft, me: PowerId): Purse {
  const treasury = shelfOf(seen, me).money;
  const asked = spending(seen, draft, me).money ?? 0;
  const science = Object.values(researchPlanOf(seen, draft, me)).reduce((sum, n) => sum + (n ?? 0), 0);
  const market = bidsCost(seen, draft, me);
  const countries = countrySpending(seen, draft, me);
  const parts: [Held, number][] = [['science', science], ['market', market], ['countries', countries], ['other', asked - science - market - countries]];
  return {
    treasury,
    money: treasury - asked,
    income: salesIncome(seen, draft, me),
    held: parts.filter(([, n]) => n > 0).map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n),
  };
}
