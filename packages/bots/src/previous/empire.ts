// Присоединение держав (Ъ18): безнадёжную зовёт в империю, сам соглашается, когда безнадёжен и столицу не удержать.
import type { Game, Order, PowerId } from '@imp/rules';
import { HOPELESS } from '@imp/rules/content';
import { unionsOpen } from '@imp/rules/modules/technology';
import { armyOf, wins } from './force.ts';
import { dip, homeOf, powersOf, provincesOf, tec } from './parts.ts';
import { reach, strangers } from './threat.ts';

/** Ы30: у зовущего втрое больше и областей, и неразбитых полков. */
const hopeless = (game: Game, power: PowerId, empire: PowerId): boolean =>
  provincesOf(game, empire).length >= HOPELESS * provincesOf(game, power).length && armyOf(game, empire).length >= HOPELESS * armyOf(game, power).length;

/** Столицу возьмут, даже если в ней встанут все полки. */
export function doomed(game: Game, power: PowerId): boolean {
  const home = homeOf(game, power);
  return strangers(game, power).some((foe) => wins(game, reach(game, foe, home), armyOf(game, power), home));
}

export function unions(game: Game, power: PowerId): Order[] {
  const calls = unionsOpen(tec(game), power) ? powersOf(game).filter((p) => p !== power && hopeless(game, p, power)) : [];
  // Согласиться можно на приглашение прошлого хода; из нескольких — к сильнейшему.
  const hosts = dip(game).unions.filter(([empire, weak]) => weak === power && powersOf(game).includes(empire) && unionsOpen(tec(game), empire) && hopeless(game, power, empire)).map(([empire]) => empire);
  const host = hosts.sort((a, b) => provincesOf(game, b).length - provincesOf(game, a).length)[0];
  return host && doomed(game, power) ? [{ power, order: 'yield', to: host }] : calls.map((to) => ({ power, order: 'absorb', to }));
}
