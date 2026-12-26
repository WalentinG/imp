// Оборона хода (Ъ12, Ъ13, Ъ68, Ъ73–Ъ75): что защищать от нынешних врагов, чем — полками или вылазкой флота.
import type { Game, Order, PowerId } from '@imp/rules';
import type { Regiment } from '@imp/rules/modules/army';
import type { Ship } from '@imp/rules/modules/navy';
import { byWorth, garrison, type Posts } from './garrison.ts';
import { withoutShip } from './overseas.ts';
import { homeOf, islander, outlands, shipsOf } from './parts.ts';
import { sortie } from './sortie.ts';
import { raidsOn, strengthOf } from './threat.ts';

export interface Defence {
  readonly posts: Posts;
  /** Приказы вылазки и корабли, которые в ней заняты. */
  readonly orders: readonly Order[];
  readonly ships: readonly Ship[];
  /** Партия без высадок, которые сорвёт вылазка; у столицы высадка остаётся: её держат и полки. */
  readonly calm: Game;
}

/** Кто сильнее каждого из врагов, держит одну столицу, землю за морем и области, у которых враг держит высадку: остальные полки нужнее в ударе. Остров держит и свои (Ъ68): высадившись в пустую, враг идёт на столицу по суше уже всем войском. */
export function defence(game: Game, power: PowerId, rivals: readonly PowerId[], army: readonly Regiment[]): Defence {
  const home = homeOf(game, power);
  const worth = byWorth(game, power);
  const place = (to: number): number => (to === home ? -1 : worth.includes(to) ? worth.indexOf(to) : worth.length);
  const raids = raidsOn(game, power, rivals).sort((a, b) => place(a.to) - place(b.to));
  const { orders, ships, beaten } = sortie(game, power, rivals, raids, shipsOf(game, power).filter((s) => s.mission?.kind !== 'landing'));
  const calm = beaten.filter((r) => r.to !== home).flatMap((r) => r.ships).reduce(withoutShip, game);
  const hot = raids.map((r) => r.to);
  const beyond = new Set(outlands(game, power));
  const strong = !islander(game, power) && rivals.every((r) => strengthOf(game, power) > strengthOf(game, r));
  const only = strong ? worth.filter((p) => beyond.has(p)) : worth;
  return { posts: garrison(calm, power, rivals, army, [...new Set([home, ...hot, ...only])]), orders, ships, calm };
}
