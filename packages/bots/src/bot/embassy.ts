// Малые страны: представительства, помощь, пакты, приглашения в империю и заступничество.
// Дружит бот с теми, до кого не достаёт по суше; с соседями — нет, их он берёт войной.
import type { Game, Order, PowerId } from '@imp/rules';
import { DEFEND_RELATION, GIFTS, JOIN_RELATION, MISSION_COST, type Mission } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf, type AidPlan } from '@imp/rules/modules/diplomacy';
import { embassiesOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { dip, minorsOf, neighboursOf, pol, shelf, tec } from './parts.ts';
import { RESERVE } from './science.ts';

/** Из денег сверх запаса бот дарит за ход эту долю. */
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

/** Страны, на которые бот не нападает: у него там представительство или с ними пакт. */
export const friendsOf = (game: Game, power: PowerId): string[] => minorsOf(game).filter((m) => missionOf(dip(game), power, m) || hasPact(dip(game), power, m));

const touches = (game: Game, power: PowerId, minor: string): boolean => {
  const { owners } = pol(game);
  return Object.keys(owners).some((p) => owners[Number(p)] === minor && neighboursOf(game.board, Number(p)).some((n) => owners[n] === power));
};

/** Сколько денег уйдёт на представительства и подарки; план подарков держится, пока его не сменят. */
export function embassyCost(game: Game, power: PowerId, orders: readonly Order[]): number {
  const missions = orders.reduce((sum, { order }) => sum + (MISSION_COST[order as Mission]?.money ?? 0), 0);
  const aid = (orders.find((o) => o.order === 'aid')?.plan ?? dip(game).aid[power]) as AidPlan;
  return missions + Object.values(aid).reduce((sum, n) => sum + n, 0);
}

export function embassies(game: Game, power: PowerId, character: Character): Order[] {
  const state = dip(game);
  const relation = (minor: string, of = power): number => relationOf(state, of, minor);
  const open = embassiesOpen(tec(game), power);
  const orders: Order[] = [];

  // Ближе к согласию — раньше; сколько стран разом, решает характер (Ъ19).
  const minors = minorsOf(game).filter((m) => !atWar(state, power, m) && (missionOf(state, power, m) || !touches(game, power, m))).sort((a, b) => relation(b) - relation(a)).slice(0, character.minors);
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

/** Ы24: вступается за страну, которая просит защиты и доверяет ему, если напал не союзник. */
export function defences(game: Game, power: PowerId): Order[] {
  const state = dip(game);
  const minors = [...new Set(state.pleas.map(([minor]) => minor))].filter(
    (m) => missionOf(state, power, m) === 'embassy' && relationOf(state, power, m) >= DEFEND_RELATION && !atWar(state, power, m),
  );
  return minors.filter((m) => state.pleas.every(([minor, attacker]) => minor !== m || !alliedWith(state, power, attacker))).map((minor) => ({ power, order: 'defend', minor }));
}
