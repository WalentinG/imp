// trade — план торговли держав (Т1–Т5, Т8).
// Вся работа — в фазе trade. Проверка приказа — checks.ts.

import type { GameEvent, PowerId } from '../../core/index.ts';
import { defineModule } from '../../engine/index.ts';
import { TRADE, type TradePlan, type TradeState } from './api.ts';
import { checkTrade, planOf } from './checks.ts';

export const trade = defineModule<TradeState>({
  id: TRADE,

  init: ({ settings }) => ({ plans: Object.fromEntries(settings.powers.map((p) => [p, { bids: {}, offers: {} }])) }),

  orders: { trade: checkTrade },

  phases: {
    trade: ({ self, orders }) => {
      const events: GameEvent[] = [];
      const plans = { ...self.plans } as Record<PowerId, TradePlan>;
      for (const order of orders) {
        // Раздел 8: из двух приказов державы за ход действует первый.
        if (orders.find((o) => o.power === order.power) === order) plans[order.power] = planOf(order);
        else events.push({ type: 'trade/orderDropped', data: { order, reason: 'такой приказ уже отдан' } });
      }
      return { state: { plans }, events };
    },
  },
});
