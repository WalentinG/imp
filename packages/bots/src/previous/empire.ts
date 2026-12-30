// Присоединение держав (Ъ18): безнадёжную зовёт в империю, сам соглашается, когда безнадёжен и столицу не удержать.
import type { Game, Order, PowerId } from '@imp/rules';
import { HOPELESS } from '@imp/rules/content';
import { newWorld } from '@imp/rules/modules/politics';
import { unionsOpen } from '@imp/rules/modules/technology';
import { armyOf, wins } from './force.ts';
import { hidden } from './overseas.ts';
import { dip, homeOf, powersOf, provincesOf, tec } from './parts.ts';
import { closing, reach, strangers } from './threat.ts';

/** Ы30: у зовущего втрое больше и областей, и неразбитых полков. */
const hopeless = (game: Game, power: PowerId, empire: PowerId): boolean =>
  provincesOf(game, empire).length >= HOPELESS * provincesOf(game, power).length && armyOf(game, empire).length >= HOPELESS * armyOf(game, power).length;

/** Й5: полки и области за закрытой землёй Нового Света не видны, а правила считают и их. Пока такая земля есть, бот никого не зовёт. */
const blind = (game: Game, power: PowerId): boolean =>
  [...newWorld(game.state.settings)].some((id) => {
    const { town, cells } = game.board.provinces.get(id)!;
    return hidden(game, power).has(town ?? cells[0]!);
  });

/** Столицу возьмут, даже если в ней встанут все полки. Флот у берега считается и без высадки: нанятый сейчас полк встанет только к следующему ходу. */
export function doomed(game: Game, power: PowerId): boolean {
  const home = homeOf(game, power);
  return strangers(game, power).some((foe) => wins(game, reach(game, foe, home, closing(game, foe, home)), armyOf(game, power), home));
}

export function unions(game: Game, power: PowerId): Order[] {
  const calls = unionsOpen(tec(game), power) && !blind(game, power) ? powersOf(game).filter((p) => p !== power && hopeless(game, p, power)) : [];
  // Согласиться можно на приглашение прошлого хода; из нескольких — к сильнейшему.
  const hosts = dip(game).unions.filter(([empire, weak]) => weak === power && powersOf(game).includes(empire) && unionsOpen(tec(game), empire) && hopeless(game, power, empire)).map(([empire]) => empire);
  const host = hosts.sort((a, b) => provincesOf(game, b).length - provincesOf(game, a).length)[0];
  return host && doomed(game, power) ? [{ power, order: 'yield', to: host }] : calls.map((to) => ({ power, order: 'absorb', to }));
}
