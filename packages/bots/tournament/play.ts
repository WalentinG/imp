// Одна партия ботов: каждый видит её своими глазами (Ъ4), ходят все разом (Ъ3).
import { resolveTurn, seenBy, type Game, type GameEvent, type PowerId } from '@imp/rules';
import { POLITICS, playing, type PoliticsState } from '@imp/rules/modules/politics';
import type { Bot } from '../src/index.ts';

/** Партия идёт до победы или столько ходов. */
export const TURNS = 150;

export interface Played {
  readonly game: Game;
  readonly winner: PowerId | null;
  /** Сколько ходов сыграно. */
  readonly turns: number;
}

const politics = (game: Game): PoliticsState => game.state.modules[POLITICS] as PoliticsState;

/** `watch` видит каждый ход: события и партию до него; `pass` — что сделать с партией перед ходом. */
export function play(game: Game, bots: (power: PowerId) => Bot, turns = TURNS, watch?: (events: readonly GameEvent[], before: Game) => void, pass: (game: Game) => Game = (same) => same): Played {
  let n = 0;
  while (n < turns && !politics(game).winner) {
    const before = (game = pass(game));
    const orders = playing(game.board, game.state.settings, politics(game)).flatMap((power) => bots(power)(seenBy(before, power), power));
    const result = resolveTurn(game, orders);
    if (result.status !== 'done') throw new Error(`Ход ${before.state.turn} ждёт ответов, а боты на вопросы не отвечают`);
    game = result.game;
    watch?.(result.events, before);
    n++;
  }
  return { game, winner: politics(game).winner, turns: n };
}
