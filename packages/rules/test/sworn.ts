// Боты с договорами («Свод правил — договоры», раздел 11, часть 7ж). Оба — бот-воин с союзником; воин нападает сам,
// заступник только дружит со странами и вступается за них. Видят одно состояние партии, поэтому о союзах и мире не сговариваются.
import { ALLY_STANDING, DEFEND_RELATION } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import { alliedWith, alliesOf, atWar, missionOf, relationOf, standingOf, type DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { playing } from '../src/modules/politics/api.ts';
import { embassies } from './diplomat.ts';
import { arm, pol } from './helpers.ts';
import { wantsPeace, warrior, type Vow } from './warrior.ts';

/** С этого хода державы ищут союзника. */
const COURTSHIP = 20;

const dip = (game: Game): DiplomacyState => game.state.modules.diplomacy as DiplomacyState;

/** Пары будущих союзников: державы без союзника, от слабейших; каждой — первый, с кем можно. */
function couples(game: Game): [PowerId, PowerId][] {
  const state = dip(game);
  const might = (p: PowerId): number => arm(game).filter((r) => r.owner === p).length + Object.values(pol(game).owners).filter((o) => o === p).length;
  const free = playing(game.board, game.state.settings, pol(game)).filter((p) => !alliesOf(state, p).length).sort((a, b) => might(a) - might(b));
  const pairs: [PowerId, PowerId][] = [];
  while (free.length) {
    const one = free.shift()!;
    const at = free.findIndex((p) => !atWar(state, one, p) && standingOf(state, one, p) >= ALLY_STANDING);
    if (at >= 0) pairs.push([one, ...free.splice(at, 1)] as [PowerId, PowerId]);
  }
  return pairs;
}

/** Предложение союза и ответы на вызовы (Ы12, Ы17). */
function pledge(game: Game, power: PowerId): Order[] {
  const pair = game.state.turn < COURTSHIP ? undefined : couples(game).find((c) => c.includes(power));
  const calls = dip(game).calls.filter((c) => c.ally === power && !atWar(dip(game), power, c.attacker)).map((c) => c.attacker);
  return [
    ...(pair ? [{ power, order: 'ally', to: pair.find((p) => p !== power)! }] : []),
    ...[...new Set(calls)].map((to) => ({ power, order: 'war', to })),
  ];
}

/** Ы22: мириться вместе. С врагом мирится, только когда того же хотят все, кто с той и с другой стороны воюет как союзник. */
function vowOf(game: Game, power: PowerId, attacks: boolean): Vow {
  const state = dip(game);
  const friends = alliesOf(state, power);
  /** Вызов ещё без ответа: союзник вступит в войну в этот же ход. */
  const called = (enemy: string): boolean => state.calls.some(({ victim, attacker }) => (victim === power && attacker === enemy) || (victim === enemy && attacker === power));
  const waits = (enemy: string): boolean =>
    called(enemy) ||
    friends.some((f) => atWar(state, f, enemy) && !wantsPeace(game, f, enemy)) ||
    alliesOf(state, enemy).some((other) => atWar(state, power, other) && !wantsPeace(game, power, other));
  return { attacks, spares: friends, waits };
}

/** Своя война и ответ на вызов одному врагу в один ход — один приказ. */
const unique = (orders: Order[]): Order[] => orders.filter((o, i) => o.order !== 'war' || orders.findIndex((x) => x.order === 'war' && x.to === o.to) === i);

/** Воин с союзником: нападает на державы и страны, кроме союзника. */
export const ally = (game: Game, power: PowerId): Order[] => unique([...pledge(game, power), ...warrior(game, power, vowOf(game, power, true))]);

/** Ы24: за кого держава может вступиться. */
const pleading = (game: Game, power: PowerId): string[] =>
  [...new Set(dip(game).pleas.map(([minor]) => minor))].filter(
    (minor) => missionOf(dip(game), power, minor) === 'embassy' && relationOf(dip(game), power, minor) >= DEFEND_RELATION && !atWar(dip(game), power, minor),
  );

/** Дипломат-заступник: дружит со странами, зовёт их в империю и вступается за них, если напал не союзник; сам войн не начинает. */
export function defender(game: Game, power: PowerId): Order[] {
  const state = dip(game);
  const saved = pleading(game, power).filter((minor) => state.pleas.every(([m, attacker]) => m !== minor || !alliedWith(state, power, attacker)));
  return unique([...pledge(game, power), ...saved.map((minor) => ({ power, order: 'defend', minor })), ...warrior(game, power, vowOf(game, power, false)), ...embassies(game, power)]);
}
