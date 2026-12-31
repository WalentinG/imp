// Союзы: предложение и ответ на вызов. Все видят одно и то же, поэтому о паре союзников боты не сговариваются.
import type { Game, Order, PowerId } from '@imp/rules';
import { ALLY_STANDING } from '@imp/rules/content';
import { alliesOf, atWar, standingOf } from '@imp/rules/modules/diplomacy';
import { risingOf } from './leader.ts';
import { dip, homeOf, powersOf, provincesOf, regimentsOf } from './parts.ts';
import { rivalsNear, strengthOf } from './threat.ts';

/** С этого хода державы ищут союзника. */
const COURTSHIP = 20;

/** Ъ11: державе угрожает чужая, чьи области рядом или чей флот может приплыть, и она сильнее. */
export const threatened = (game: Game, power: PowerId): boolean => rivalsNear(game, power).some((p) => strengthOf(game, p) > strengthOf(game, power));

/** Пары будущих союзников: державы без союзника, которым угрожают, кроме растущего (Ъ23, Ъ137), сперва те, кому угрожают, от слабейших; каждой — первый, с кем можно. При равной силе — по месту столицы, а не по номеру в списке. */
function couples(game: Game): [PowerId, PowerId][] {
  const state = dip(game);
  const might = (p: PowerId): number => regimentsOf(game, p).length + provincesOf(game, p).length;
  // Ъ137: против растущего союзника ищет каждый, а не только тот, кому угрожает сосед.
  const leader = risingOf(game);
  const free = powersOf(game).filter((p) => p !== leader && !alliesOf(state, p).length && (leader !== null || threatened(game, p))).sort((a, b) => Number(threatened(game, b)) - Number(threatened(game, a)) || might(a) - might(b) || homeOf(game, a) - homeOf(game, b));
  const pairs: [PowerId, PowerId][] = [];
  while (free.length) {
    const one = free.shift()!;
    const at = free.findIndex((p) => !atWar(state, one, p) && standingOf(state, one, p) >= ALLY_STANDING);
    if (at >= 0) pairs.push([one, free.splice(at, 1)[0]!]);
  }
  return pairs;
}

/** Предложение союза и ответы на вызовы (Ы12, Ы17). */
export function pledges(game: Game, power: PowerId): Order[] {
  const pair = game.state.turn < COURTSHIP ? undefined : couples(game).find((c) => c.includes(power));
  const calls = dip(game).calls.filter((c) => c.ally === power && !atWar(dip(game), power, c.attacker)).map((c) => c.attacker);
  return [
    ...(pair ? [{ power, order: 'ally', to: pair.find((p) => p !== power)! }] : []),
    ...[...new Set(calls)].map((to) => ({ power, order: 'war', to })),
  ];
}
