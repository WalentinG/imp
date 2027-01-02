// Беззащитная держава (Ъ170, Ъ171, Ъ174): кто строит, а войска не держит, — добыча для всех, не дожидаясь, пока он уйдёт в отрыв. Кто за него играет, бот не знает (Ъ22).
import type { Game, PowerId } from '@imp/rules';
import { alliedWith } from '@imp/rules/modules/diplomacy';
import { bandOf, growthOf, runaway } from './leader.ts';
import { dip, powersOf } from './parts.ts';
import { strengthOf } from './threat.ts';

/** Ъ170: с этого хода у соседей уже есть с чем прийти. */
const OPEN = 15;
/** Ъ170: полков не больше такой доли от среднего у остальных. */
const BARE = 1 / 2;
/** Ъ170: кто вырос больше обычного на столько, тому и войско нужно под рост: не меньше такой доли от него. */
const GROWN = 1.15;
const KEPT = 3 / 4;
/** Ъ174: до этого хода союз бережёт и беззащитного: в начале слабы все. */
const SHELTER = 40;

/** Рост державы в долях от обычной. */
export const growth = (game: Game, power: PowerId): number => {
  const all = powersOf(game);
  return (growthOf(game, power) * all.length) / (all.reduce((sum, p) => sum + growthOf(game, p), 0) || 1);
};

/** Ъ170: держава без войска: полков вдвое меньше, чем в среднем у остальных, а у выросшей — меньше трёх четвертей того, что положено по росту. */
export function isSoft(game: Game, power: PowerId): boolean {
  const all = powersOf(game);
  const rest = all.filter((p) => p !== power);
  if (game.state.turn < OPEN || !rest.length || !all.includes(power)) return false;
  const band = (bandOf(game, power) * rest.length) / (rest.reduce((sum, p) => sum + bandOf(game, p), 0) || 1);
  const grown = growth(game, power);
  return band <= BARE || (grown >= GROWN && band <= KEPT * grown);
}

/** Ъ174: кого союз больше не прикрывает: ушедшего в отрыв и беззащитного — выросшего сразу, прочего с SHELTER. Видят это все, и союзник уходит от него в тот же ход, в который остальные перестают его считать. */
export const forsaken = (game: Game, power: PowerId): boolean => runaway(game) === power || (isSoft(game, power) && (game.state.turn >= SHELTER || growth(game, power) >= GROWN));

/** Ъ171: на кого из беззащитных идти: не союзник, и войска у него — с союзниками, если союз ещё прикрывает, — меньше нашего; кто больше вырос — первым. */
export const softFor = (game: Game, power: PowerId): PowerId[] =>
  powersOf(game)
    .filter((p) => p !== power && isSoft(game, p) && !alliedWith(dip(game), power, p) && (forsaken(game, p) ? bandOf(game, p) : strengthOf(game, p)) < strengthOf(game, power))
    .sort((a, b) => growthOf(game, b) - growthOf(game, a));
