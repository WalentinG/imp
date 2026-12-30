// Малые страны: представительства, помощь, пакты, приглашения в империю и заступничество.
// Дружит бот с теми, до кого не достаёт по суше; с соседями — нет, их он берёт войной. У острова соседи — все, к чьему берегу можно пристать; племён это не касается.
import type { Game, Order, PowerId } from '@imp/rules';
import { DEFEND_RELATION, GIFTS, JOIN_RELATION, MISSION_COST, type Mission } from '@imp/rules/content';
import { alliedWith, atWar, hasPact, missionOf, relationOf, type AidPlan } from '@imp/rules/modules/diplomacy';
import { distance } from '@imp/rules/board';
import { capitalOf, tribesOnMap } from '@imp/rules/modules/politics';
import { embassiesOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { knownTribes } from './overseas.ts';
import { dip, islander, minorsOf, neighboursOf, pol, shelf, tec } from './parts.ts';
import { FLOOR, RESERVE } from './purse.ts';
import { shoreOf } from './threat.ts';

/** Из денег сверх запаса бот дарит за ход эту долю. */
const SHARE = 1 / 4;
const GIFT_STEPS = [0, ...GIFTS.keys()];
/** Каждому племени бот дарит за ход столько: колония, которую ждут до больших денег, достаётся другому. */
const TRIBE_GIFT = 300;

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
  const afloat = islander(game, power) && !tribesOnMap(game.state.settings).includes(minor);
  return Object.keys(owners).map(Number).some((p) => owners[p] === minor && ((afloat && shoreOf(game, p) !== null) || neighboursOf(game.board, p).some((n) => owners[n] === power)));
};

/** На столько соперник впереди в отношениях — и племя уже его. */
const LEAD = 20;

/** Племена по порядку ухаживания: сперва где бот уже открыл представительство, потом ближние к своей столице — так соседи по морю не делят одно племя. */
function courted(game: Game, power: PowerId, tribes: readonly string[]): string[] {
  const far = (tribe: string): number => distance(game.board, game.board.cells[capitalOf(pol(game), power)]!, game.board.cells[capitalOf(pol(game), tribe)]!);
  const mine = (tribe: string): number => Number(!!missionOf(dip(game), power, tribe));
  // Где соперник ушёл вперёд, там не догнать: такое племя — последним.
  const lost = (tribe: string): number => Number(game.state.settings.powers.some((p) => p !== power && relationOf(dip(game), p, tribe) > relationOf(dip(game), power, tribe) + LEAD));
  return [...tribes].sort((a, b) => lost(a) - lost(b) || mine(b) - mine(a) || far(a) - far(b));
}

/** Сколько денег уйдёт на представительства и подарки; план подарков держится, пока его не сменят. */
export function embassyCost(game: Game, power: PowerId, orders: readonly Order[]): number {
  const missions = orders.reduce((sum, { order }) => sum + (MISSION_COST[order as Mission]?.money ?? 0), 0);
  const aid = (orders.find((o) => o.order === 'aid')?.plan ?? dip(game).aid[power]) as AidPlan;
  return missions + Object.values(aid).reduce((sum, n) => sum + n, 0);
}

/** Ъ51: представительство у малой страны — разовая трата, если после неё в казне остаётся запас; подарки ей идут каждый ход и берут не больше `budget`. Племенам (Ъ42) — из казны сверх `FLOOR`, раньше прочих. */
export function embassies(game: Game, power: PowerId, character: Character, budget = Infinity): Order[] {
  const state = dip(game);
  const relation = (minor: string, of = power): number => relationOf(state, of, minor);
  const open = embassiesOpen(tec(game), power);
  const orders: Order[] = [];

  // Ближе к согласию — раньше; сколько стран разом, решает характер (Ъ19).
  const ranked = minorsOf(game).filter((m) => !atWar(state, power, m) && (missionOf(state, power, m) || !touches(game, power, m))).sort((a, b) => relation(b) - relation(a));
  // Племена — отдельным счётом и только открытые (Й14): их зовут в колонии.
  const tribes = tribesOnMap(game.state.settings);
  const known = character.tribes ? knownTribes(game, power) : [];
  const minors = [...ranked.filter((m) => !tribes.includes(m)).slice(0, character.minors), ...courted(game, power, ranked.filter((m) => known.includes(m))).slice(0, character.tribes)];
  let money = shelf(game, power).money - RESERVE;
  let purse = shelf(game, power).money - FLOOR;
  for (const minor of minors) {
    const mission = missionOf(state, power, minor);
    const next: Mission | null = !mission ? 'consulate' : mission === 'consulate' && open ? 'embassy' : null;
    if (!next || (tribes.includes(minor) ? purse : money) < MISSION_COST[next].money!) continue;
    orders.push({ power, order: next, minor });
    money -= MISSION_COST[next].money!;
    purse -= MISSION_COST[next].money!;
  }

  const friends = minors.filter((m) => missionOf(state, power, m) === 'embassy');
  const ready = (minor: string): boolean => relation(minor) >= JOIN_RELATION && game.state.settings.powers.every((p) => p === power || relation(minor, p) < relation(minor));
  orders.push(...friends.filter(ready).map((minor) => ({ power, order: 'join', minor })));
  // Ы8: пакт с каждым другом, которого ещё не зовут в империю: +10 один раз.
  orders.push(...friends.filter((m) => !ready(m) && !hasPact(state, power, m)).map((minor) => ({ power, order: 'pact', minor })));
  const plan: AidPlan = {};
  for (const tribe of friends.filter((m) => tribes.includes(m) && !ready(m))) {
    if (purse < TRIBE_GIFT) break;
    plan[tribe] = TRIBE_GIFT;
    purse -= TRIBE_GIFT;
    money -= TRIBE_GIFT;
  }
  Object.assign(plan, aidFor(friends.filter((m) => !tribes.includes(m) && !ready(m)), Math.min(budget, Math.max(0, money * SHARE))));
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
