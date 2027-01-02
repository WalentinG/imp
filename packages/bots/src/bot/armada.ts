// Боевой флот державы (Ъ140–Ъ143): сколько боевых кораблей держать, какой вид строить и переделывать, каких наук ждать. Как флот ходит — squadron.ts.
import type { Game, PowerId } from '@imp/rules';
import { portZone } from '@imp/rules/board';
import { atWar } from '@imp/rules/modules/diplomacy';
import { SHIPS, SHIP_KINDS, TECHS, type ShipKind, type TechId } from '@imp/rules/content';
import { might, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { recipeOpen, shipOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { young } from './growth.ts';
import { affords, dip, islander, isMerchant, pol, powersOf, shelf, shipsOf, tec, workersOf } from './parts.ts';

/** Боевые корабли державы. */
export const warshipsOf = (game: Game, power: PowerId): Ship[] => shipsOf(game, power).filter((s) => !isMerchant(s));

/** Ъ140: флот нужен тому, чья столица выходит к морю, от которого есть путь к столице другой державы. */
export function harbour(game: Game, power: PowerId): boolean {
  const gate = (p: PowerId) => portZone(game.board, capitalOf(pol(game), p));
  return gate(power) !== null && powersOf(game).some((p) => p !== power && gate(p) !== null && stepsBetween(game.board, pol(game), power, 'home', gate(p)!) !== null);
}

/** С таким числом боевых кораблей в характере держава морская. */
const SAILOR = 3;
/** Ъ190: а с таким — сухопутная: первый корабль ей нужен, когда она выросла вдвое против прочих. */
const SHY = 1;
export const ashore = ({ raiders }: Character): boolean => raiders <= SHY;
/** Ъ189: любитель флота строит боевые, пока ещё мал, и раньше полка. */
export const naval = ({ raiders }: Character): boolean => raiders >= SAILOR;

/** Ъ140: морская держава — остров, душитель (Ъ86) и та, у кого флот в характере. */
export const maritime = (game: Game, power: PowerId, character: Character): boolean => islander(game, power) || !!character.choke || naval(character);

/** Ъ140: первый боевой корабль — с семи рабочих, морской державе — с пяти; дальше по одному на пять и на четыре рабочих. Любителю флота (Ъ189) — по одному на шесть: он строит раньше полка, и с большим флотом не растёт; сухопутной (Ъ190) — на десять. */
const SINCE = { land: 7, sea: 5, naval: 6, shy: 14 } as const;
const PER = { land: 5, sea: 4, naval: 6, shy: 10, great: 3 } as const;
/** Ъ140: с таким числом рабочих держава большая: без перевеса на море ей не взять того, кто отсиживается за водой. */
const GREAT = 20;

/** Ъ140: сколько боевых кораблей положено державе её размера. */
export function fleetSize(game: Game, power: PowerId, sea: boolean, kind: keyof typeof SINCE = sea ? 'sea' : 'land'): number {
  const workers = workersOf(game, power);
  if (workers < SINCE[kind] || !harbour(game, power)) return 0;
  return Math.max(1, Math.floor(workers / (workers >= GREAT ? PER.great : PER[kind])));
}

/** Открытые боевые виды; пароходам нужна сталь — без её плавки их нет. */
export const warshipKinds = (game: Game, power: PowerId): ShipKind[] =>
  SHIP_KINDS.filter((kind) => SHIPS[kind].class !== 'merchant' && shipOpen(tec(game), power, kind) && (!('steel' in SHIPS[kind].cost) || recipeOpen(tec(game), power, 'steel')));

/** Мощь (Щ24) на улов (Щ36): фрегат слабее галеона, но ловит груза в два с половиной раза больше и не отстаёт от купцов. */
const alone = (kind: ShipKind): number => might([{ kind, damage: 0 }]) * Math.min(SHIPS[kind].fire, SHIPS[kind].speed);

/** Ъ141: корабль своей эпохи — лучший по мощи и улову из открытых боевых видов; null — ни один не открыт. */
export const warship = (game: Game, power: PowerId): ShipKind | null => warshipKinds(game, power).sort((a, b) => alone(b) - alone(a))[0] ?? null;

/** Столько купцов уже возят товар — и следующий корабль может быть боевым (Ъ80, Ъ140). */
const CONVOY = 2;

/** Ъ141: столько первых боевых кораблей — самые дешёвые: галеону нужно одиннадцать досок, и стройки забирают их раньше. С двумя потопленный шлюп меняли бы на шлюп до конца партии. */
const CHEAP = 1;
/** Ъ189: у любителя флота — двое: пара шлюпов ловит груза больше галеона и встаёт раньше. */
const PACK = 2;

/** Ъ80: идёт война с державой, у чьей столицы есть море. */
export const hunting = (game: Game, power: PowerId): boolean => powersOf(game).some((p) => p !== power && atWar(dip(game), power, p) && portZone(game.board, capitalOf(pol(game), p)) !== null);

/** Ъ140: какой боевой корабль державе пора строить; null — флота хватает, строить нечего или купцов мало. */
export function due(game: Game, power: PowerId, character: Character): ShipKind | null {
  const own = shipsOf(game, power);
  const armed = warshipsOf(game, power).length;
  // Ъ80: на войне с приморской державой боевых — не меньше, чем в характере, и верфь копит на них (Ъ142); сухопутной и на войне — по росту (Ъ190).
  const least = hunting(game, power) && !young(game, power) && !ashore(character) ? character.raiders : 0;
  const enough = armed >= Math.max(fleetSize(game, power, maritime(game, power, character), naval(character) ? 'naval' : maritime(game, power, character) ? 'sea' : ashore(character) ? 'shy' : 'land'), least);
  if (enough || own.length - armed < CONVOY) return null;
  return armed >= (naval(character) ? PACK : CHEAP) ? warship(game, power) : (warshipKinds(game, power).filter((kind) => !('steel' in SHIPS[kind].cost)).sort((a, b) => SHIPS[a].cost.lumber - SHIPS[b].cost.lumber)[0] ?? null);
}

/** Ъ143: корабль дома, который можно переделать в лучший вид своего рода (Щ9): по одному за ход, пока в казне есть запас. */
export function rearm(game: Game, power: PowerId, reserve: number): { ship: Ship; kind: ShipKind } | null {
  if (shelf(game, power).money < reserve) return null;
  for (const ship of warshipsOf(game, power)) {
    const kind = warshipKinds(game, power).filter((k) => SHIPS[k].class === SHIPS[ship.kind].class && SHIP_KINDS.indexOf(k) > SHIP_KINDS.indexOf(ship.kind)).at(-1);
    if (ship.at === undefined && kind && affords(game, power, SHIPS[kind].cost)) return { ship, kind };
  }
  return null;
}

/** Наука со всеми предшественниками, от первых к ней самой. */
const path = (id: TechId): TechId[] => [...TECHS[id].needs.flatMap(path), id];

/** С таким числом рабочих держава учит и второй род кораблей, с таким — линейный корабль. */
const SECOND = 12;
const LINE = 16;

/** Ъ144: заявка флота науке, одна цель за раз: сперва шлюп, потом галеон, выросшей — линейный корабль, морской — фрегат. Заявляют на два рабочих раньше первого корабля: к нему наука успеет. */
export function fleetTechs(game: Game, power: PowerId, character: Character): TechId[] {
  const sea = maritime(game, power, character);
  const workers = workersOf(game, power);
  if (workers < SINCE[sea ? 'sea' : 'land'] - 2 || !harbour(game, power)) return [];
  const { known } = tec(game)[power]!;
  // Ъ193: «каперские компании» морской державе — как только есть первый боевой корабль: с ними та же стая ловит в полтора раза больше; прочим — после галеона.
  const letters: TechId[] = warshipsOf(game, power).length ? ['privateeringCompanies'] : [];
  const goals: TechId[] = ['navigation', ...(sea ? letters : []), ...(workers >= SECOND ? [('convoying' as const), ...(ashore(character) ? [] : letters)] : []), ...(workers >= LINE ? (['shipOfTheLine'] as const) : []), ...(sea && workers >= SECOND ? (['advancedHullDesign'] as const) : [])];
  const goal = goals.find((id) => !known.includes(id));
  return goal ? [...new Set(path(goal))].filter((id) => !known.includes(id)) : [];
}
