// Угроза (Ъ9, Ъ12): кто достаёт до области уже в этот ход и какой силой.
// Полк бьёт только оттуда, где стоял в начале хода, а переходы защитника идут раньше боёв, поэтому угроза видна точно.
import type { Game, PowerId } from '@imp/rules';
import { coastTouches, portZone, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { REGIMENTS, SHIPS } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { alliesOf } from '@imp/rules/modules/diplomacy';
import { armyOf } from './force.ts';
import { civ, dip, homeOf, nav, neighboursOf, overland, pol, powersOf, provincesOf, shipsOf } from './parts.ts';

/** Зона у берега области: в неё выходит её город. */
export function shoreOf(game: Game, to: ProvinceId): ZoneId | null {
  const { town } = game.board.provinces.get(to)!;
  const zone = town === null ? null : portZone(game.board, town);
  // Ь47: берег в горах десант не принимает.
  return zone !== null && coastTouches(game.board, to, zone) ? zone : null;
}

/** Сколько огня в полку: без огня форт не взять. */
const punch = (r: Regiment): number => REGIMENTS[r.kind].fire * (100 - r.losses);

/** Полки державы, которые могут напасть на область: стоят рядом или в порту, а у берега их корабли — тогда не больше, чем трюмов, и сильнейшие (Ъ68). Чужих заданий не видно, поэтому десантом считается любой корабль в зоне. */
export function reach(game: Game, foe: PowerId, to: ProvinceId): Regiment[] {
  const army = armyOf(game, foe);
  const near = neighboursOf(game.board, to);
  const shore = shoreOf(game, to);
  const room = shore === null ? 0 : nav(game).ships.filter((s) => s.owner === foe && s.at === shore).reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
  const ports = [homeOf(game, foe), ...civ(game).ports.map((cell) => game.board.cells[cell]!.province)];
  const aboard = room ? army.filter((r) => !near.includes(r.province) && ports.includes(r.province)).sort((a, b) => punch(b) - punch(a)).slice(0, room) : [];
  return [...army.filter((r) => near.includes(r.province)), ...aboard];
}

/** Чужие державы, от которых стоит беречься: все, кроме союзников. */
export const strangers = (game: Game, power: PowerId): PowerId[] => powersOf(game).filter((p) => p !== power && !alliesOf(dip(game), power).includes(p));

/** Ъ9: сила державы — её неразбитые полки и полки её союзников. */
export const strengthOf = (game: Game, power: PowerId): number => [power, ...alliesOf(dip(game), power)].reduce((sum, p) => sum + armyOf(game, p).length, 0);

/** Чужие державы, с которыми есть общая граница или до которых по суше не дойти, но у которых есть корабли. */
export function rivalsNear(game: Game, power: PowerId): PowerId[] {
  const near = new Set(provincesOf(game, power).flatMap((p) => neighboursOf(game.board, p)).map((p) => pol(game).owners[p]));
  const land = overland(game, power);
  return strangers(game, power).filter((p) => near.has(p) || (!land.has(homeOf(game, p)) && shipsOf(game, p).length > 0));
}
