// Дипломатия колонизатора: представительства, подарки тем, кто ближе к согласию, приглашения и заступничество.
import type { Game, Order, PowerId } from '@imp/rules';
import { GIFTS, JOIN_RELATION, MISSION_COST } from '@imp/rules/content';
import { hasPact, missionOf, relationOf, type AidPlan } from '@imp/rules/modules/diplomacy';
import { dip } from '../first/parts.ts';
import { RESERVE, accepted, countriesOf, knownTribes, money } from './common.ts';

const STEPS = [0, ...GIFTS.keys()];

/** На сколько держава впереди лучшего соперника в этой стране. */
export const lead = (game: Game, power: PowerId, minor: string): number =>
  relationOf(dip(game), power, minor) - Math.max(0, ...game.state.settings.powers.filter((p) => p !== power).map((p) => relationOf(dip(game), p, minor)));

/** Помощь на `budget`: сперва всем по мелкому подарку, потом всем по следующему; мелкие выгоднее. `friends` — от важных к прочим. */
function aidFor(friends: readonly string[], budget: number): AidPlan {
  const plan: AidPlan = {};
  for (let i = 1; i < STEPS.length; i++)
    for (const minor of friends) {
      const more = STEPS[i]! - STEPS[i - 1]!;
      if ((plan[minor] ?? 0) !== STEPS[i - 1] || more > budget) continue;
      plan[minor] = STEPS[i]!;
      budget -= more;
    }
  return plan;
}

/** `tribes` — со сколькими племенами дружить. */
export function gifts(game: Game, power: PowerId, tribes: number): Order[] {
  const state = dip(game);
  const orders: Order[] = [];
  const near = (a: string, b: string): number => lead(game, power, b) - lead(game, power, a) || relationOf(state, power, b) - relationOf(state, power, a);
  const mine = (m: string): number => Number(!!missionOf(state, power, m));
  const friends = [...countriesOf(game).sort(near), ...knownTribes(game, power).sort((a, b) => mine(b) - mine(a) || near(a, b)).slice(0, tribes)];
  let purse = money(game, power) - RESERVE;
  for (const minor of friends) {
    const order = missionOf(state, power, minor) ? 'embassy' : 'consulate';
    if (purse < MISSION_COST[order].money! || !accepted(game, { power, order, minor })) continue;
    orders.push({ power, order, minor });
    purse -= MISSION_COST[order].money!;
  }
  const hosts = friends.filter((m) => missionOf(state, power, m) === 'embassy');
  const joining = hosts.filter((minor) => accepted(game, { power, order: 'join', minor }));
  orders.push(...joining.map((minor) => ({ power, order: 'join', minor })));
  orders.push(...hosts.filter((m) => !joining.includes(m) && !hasPact(state, power, m)).map((minor) => ({ power, order: 'pact', minor })));
  // Кто недосягаемо впереди и уже вправе звать страну, тому её не перекупить.
  const open = hosts.filter((m) => !joining.includes(m) && !(relationOf(state, power, m) - lead(game, power, m) >= JOIN_RELATION && lead(game, power, m) < -30));
  const plan = aidFor(open, Math.max(0, purse));
  if (JSON.stringify(plan) !== JSON.stringify(state.aid[power])) orders.push({ power, order: 'aid', plan });
  return orders;
}
