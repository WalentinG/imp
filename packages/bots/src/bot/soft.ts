// Беззащитная держава (Ъ170, Ъ171): кто строит, а войска не держит, — добыча для всех, не дожидаясь, пока он уйдёт в отрыв. Кто за него играет, бот не знает (Ъ22).
import type { Game, PowerId } from '@imp/rules';
import { alliedWith } from '@imp/rules/modules/diplomacy';
import { bandOf, growthOf } from './leader.ts';
import { dip, powersOf } from './parts.ts';
import { strengthOf } from './threat.ts';

/** Ъ170: с этого хода у соседей уже есть с чем прийти. */
const OPEN = 15;
/** Ъ170: полков не больше такой доли от среднего у остальных. */
const BARE = 1 / 2;

/** Ъ170: держава без войска: полков вдвое меньше, чем в среднем у остальных, а то и меньше. */
export function isSoft(game: Game, power: PowerId): boolean {
  const rest = powersOf(game).filter((p) => p !== power);
  if (game.state.turn < OPEN || !rest.length || !powersOf(game).includes(power)) return false;
  return bandOf(game, power) <= (BARE * rest.reduce((sum, p) => sum + bandOf(game, p), 0)) / rest.length;
}

/** Ъ171: на кого из беззащитных идти: не союзник, и с его союзниками войска меньше нашего; кто больше построил — первым. */
export const softFor = (game: Game, power: PowerId): PowerId[] =>
  powersOf(game)
    .filter((p) => p !== power && isSoft(game, p) && !alliedWith(dip(game), power, p) && strengthOf(game, p) < strengthOf(game, power))
    .sort((a, b) => growthOf(game, b) - growthOf(game, a));
