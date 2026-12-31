// Гонка к победе (Ъ123, Ъ124, Ъ126): скольких областей не хватает каждой державе и за сколько ходов она их доберёт. Памяти нет: темп выводится из партии.
import type { Game, PowerId } from '@imp/rules';
import { newWorld, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { armyOf } from './force.ts';
import { pol, powersOf } from './parts.ts';
import { homelands } from './stance.ts';

/** Ъ123: во столько полко-ходов встаёт одна область: бой, ход на сбор и пять-шесть ходов лечения (Ш9). */
const TOLL = 30;
/** Ъ124: к этому ходу у державы есть войско на малую страну: форт 1 и четыре полка. */
const RIPE = 45;
/** Ъ124: держав осталось столько — ждать нечего и раньше. */
const FEW = 4;
/** Ъ124: такая доля нужных областей у кого-нибудь — тоже. */
const HALF = 1 / 2;
/** Ъ126: рвутся, когда до победы по расчёту не больше стольких ходов: дольше науку не останавливают. */
const SPRINT = 12;
/** Ъ126: и не раньше, чем останется взять такую долю нужного: на малой карте большое войско «успевает» с первых ходов. */
const CLOSE = 1 / 3;

const heldBy = (game: Game, power: PowerId): number => provincesHeld(game.state.settings, pol(game), power);

/** Скольких областей Старого Света державе не хватает до победы. */
export const lacking = (game: Game, power: PowerId): number => provincesToWin(game.board, game.state.settings) - heldBy(game, power);

/** Ъ123: темп, областей за ход, — больший из двух: что держава прибавила с начала партии и что берут её годные полки. */
export function paceOf(game: Game, power: PowerId): number {
  const overseas = newWorld(game.state.settings);
  const gained = heldBy(game, power) - homelands(game, power).filter((p) => !overseas.has(p)).length;
  return Math.max(gained / game.state.turn, armyOf(game, power).length / TOLL);
}

/** Ъ123: через сколько ходов держава победит при нынешнем темпе; без темпа — никогда. */
export function etaOf(game: Game, power: PowerId): number {
  const lack = lacking(game, power);
  return lack <= 0 ? 0 : lack / paceOf(game, power);
}

/** Ъ124: пора брать малые страны подряд, не дожидаясь срока характера. */
export const hunting = (game: Game): boolean =>
  game.state.turn >= RIPE || powersOf(game).length <= FEW || powersOf(game).some((p) => heldBy(game, p) >= HALF * provincesToWin(game.board, game.state.settings));

/** Ъ62, Ъ126: рывок — по расчёту гонки держава успевает: осталось не больше трети нужного и SPRINT ходов, и никто не придёт раньше. */
export const dashing = (game: Game, power: PowerId): boolean =>
  lacking(game, power) <= CLOSE * provincesToWin(game.board, game.state.settings) && etaOf(game, power) <= SPRINT && powersOf(game).every((p) => p === power || etaOf(game, p) > etaOf(game, power));
