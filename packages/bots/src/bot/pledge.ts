// Союзы: предложение и ответ на вызов. Все видят одно и то же, поэтому о паре союзников боты не сговариваются.
import type { Game, Order, PowerId } from '@imp/rules';
import { ALLY_STANDING } from '@imp/rules/content';
import { alliesOf, atWar, standingOf } from '@imp/rules/modules/diplomacy';
import { dip, pol, powersOf, regimentsOf } from './parts.ts';

/** С этого хода державы ищут союзника. */
const COURTSHIP = 20;

/** Пары будущих союзников: державы без союзника, от слабейших; каждой — первый, с кем можно. */
function couples(game: Game): [PowerId, PowerId][] {
  const state = dip(game);
  const might = (p: PowerId): number => regimentsOf(game, p).length + Object.values(pol(game).owners).filter((o) => o === p).length;
  const free = powersOf(game).filter((p) => !alliesOf(state, p).length).sort((a, b) => might(a) - might(b));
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
