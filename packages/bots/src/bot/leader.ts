// Против лидера (Ъ22–Ъ25). Кто за лидера играет, бот не знает и не спрашивает.
import type { Game, PowerId } from '@imp/rules';
import { provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { pol, powersOf } from './parts.ts';

/** Ъ22: такая доля областей, нужных для победы, делает державу лидером. */
const LEAD = 7 / 10;

/** Ъ89: с такой доли нужных областей растущего уже давят. */
const RISING = 45 / 100;

/** Ъ89: растущий — областей больше, чем у каждой другой державы, и уже не меньше доли RISING от нужных для победы. */
export const risingOf = (game: Game): PowerId | null => topOf(game, RISING);

/** Ъ22: держава, у которой областей больше, чем у каждой другой, и не меньше доли LEAD от нужных для победы; null — лидера нет. */
export const leaderOf = (game: Game): PowerId | null => topOf(game, LEAD);

function topOf(game: Game, share: number): PowerId | null {
  const { settings } = game.state;
  const [first, second] = powersOf(game).map((power) => ({ power, held: provincesHeld(settings, pol(game), power) })).sort((a, b) => b.held - a.held);
  return first && first.held > (second?.held ?? 0) && first.held >= share * provincesToWin(game.board, settings) ? first.power : null;
}

/** Ъ23: лидер, против которого держава объединяется с остальными; null — его нет или это она сама. */
export const menace = (game: Game, power: PowerId): PowerId | null => {
  const leader = leaderOf(game);
  return leader === power ? null : leader;
};
