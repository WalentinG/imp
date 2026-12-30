// Путь к победе (Ъ58): скольких областей не хватает и чья земля даёт их дешевле. Новый Свет в победу не идёт (Й2).
import type { Game, PowerId } from '@imp/rules';
import { newWorld, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { fortIn } from './force.ts';
import { pol, powersOf } from './parts.ts';
import { tied } from './rear.ts';
import { strengthOf } from './threat.ts';

/** Скольких областей Старого Света державе не хватает до победы. */
export const lacking = (game: Game, power: PowerId): number => provincesToWin(game.board, game.state.settings) - provincesHeld(game.state.settings, pol(game), power);

/** Чем больше, тем выгоднее страна как жертва: сколько её областей идёт в победу на каждый полк и форт, который их держит; полки завоевателя, занятые другими врагами, не в счёт (Ъ79). Взята столица — берут и остальное: оно ничьё (Э5). */
export function appeal(game: Game, power: PowerId, prey: string): number {
  const overseas = newWorld(game.state.settings);
  const land = [...game.board.provinces.keys()].filter((p) => pol(game).owners[p] === prey && !overseas.has(p));
  const forts = land.reduce((sum, p) => sum + fortIn(game, p), 0);
  return Math.min(land.length, Math.max(1, lacking(game, power))) / (1 + Math.max(0, strengthOf(game, prey) - tied(game, power, prey)) + forts);
}

/** Ъ62: рывок — не хватает не больше этой доли нужных областей, а войско сильнейшее. */
const CLOSE = 1 / 3;
export const dashing = (game: Game, power: PowerId): boolean =>
  lacking(game, power) <= CLOSE * provincesToWin(game.board, game.state.settings) && powersOf(game).every((p) => p === power || strengthOf(game, p) < strengthOf(game, power));
