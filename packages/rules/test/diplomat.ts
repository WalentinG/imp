// Бот-дипломат: прежний бот и ещё шесть дел («Свод правил — дипломатия», раздел 10; пакты — «Свод правил — договоры», Ы8).
import { GIFTS, JOIN_RELATION, MISSION_COST, type Mission } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import { hasPact, missionOf, relationOf, type AidPlan, type DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { minorsLeft } from '../src/modules/politics/api.ts';
import { embassiesOpen } from '../src/modules/technology/api.ts';
import { bot } from './bot.ts';
import { pol, research, shelf, tec } from './helpers.ts';

/** Столько денег бот оставляет торговле; из остального дарит за ход эту долю. */
const RESERVE = 1000;
const SHARE = 1 / 4;

const GIFT_STEPS = [0, ...GIFTS.keys()];

/** Помощь на `budget` долларов: сначала всем по самому мелкому подарку, потом всем по следующему — мелкие выгоднее. */
function aidFor(minors: readonly string[], budget: number): AidPlan {
  const plan: AidPlan = {};
  for (let i = 1; i < GIFT_STEPS.length; i++)
    for (const minor of minors) {
      const more = GIFT_STEPS[i]! - GIFT_STEPS[i - 1]!;
      if ((plan[minor] ?? 0) !== GIFT_STEPS[i - 1] || more > budget) continue;
      plan[minor] = GIFT_STEPS[i]!;
      budget -= more;
    }
  return plan;
}

/** Представительства, приглашения, пакты и помощь. */
export function embassies(game: Game, power: PowerId): Order[] {
  const state = game.state.modules.diplomacy as DiplomacyState;
  const relation = (minor: string, of = power): number => relationOf(state, of, minor);
  const orders: Order[] = [];
  const open = embassiesOpen(tec(game), power);
  if (!open && game.state.turn === 1) orders.push(research({ diplomaticExpertise: 40 }, power));

  // Ближе к согласию — раньше.
  const minors = minorsLeft(game.state.settings, pol(game)).sort((a, b) => relation(b) - relation(a));
  let money = shelf(game, power).money - RESERVE;
  for (const minor of minors) {
    const mission = missionOf(state, power, minor);
    const next: Mission | null = !mission ? 'consulate' : mission === 'consulate' && open ? 'embassy' : null;
    if (!next || money < MISSION_COST[next].money!) continue;
    orders.push({ power, order: next, minor });
    money -= MISSION_COST[next].money!;
  }

  const friends = minors.filter((m) => missionOf(state, power, m) === 'embassy');
  const ready = (minor: string): boolean => relation(minor) >= JOIN_RELATION && game.state.settings.powers.every((p) => p === power || relation(minor, p) < relation(minor));
  orders.push(...friends.filter(ready).map((minor) => ({ power, order: 'join', minor })));
  // Ы8: пакт с каждым другом, которого ещё не зовут в империю: +10 один раз.
  orders.push(...friends.filter((m) => !ready(m) && !hasPact(state, power, m)).map((minor) => ({ power, order: 'pact', minor })));
  const plan = aidFor(friends.filter((m) => !ready(m)), Math.max(0, money * SHARE));
  if (JSON.stringify(plan) !== JSON.stringify(state.aid[power])) orders.push({ power, order: 'aid', plan });
  return orders;
}

export const diplomat = (game: Game, power: PowerId): Order[] => [
  ...bot(game, power),
  ...(game.state.turn === 1 ? [{ power, order: 'holds', split: {} }] : []), // трюмы — торговле, а не грузу новых портов
  ...embassies(game, power),
];
