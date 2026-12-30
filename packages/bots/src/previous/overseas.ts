// Новый Свет (10д): кому туда плыть, какой корабль ищет землю и чьи области брать с моря. На карте без Нового Света всё здесь пусто.
import type { Game, Order, PowerId } from '@imp/rules';
import { seaZones, type CellId, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { hiddenFrom, lotOf } from '@imp/rules/modules/civilians';
import { atWar, missionOf } from '@imp/rules/modules/diplomacy';
import { placeOf, stepsBetween, type NavyState, type Ship } from '@imp/rules/modules/navy';
import { capitalOf, newWorld, tribesOnMap } from '@imp/rules/modules/politics';
import { merchantsOpen } from '@imp/rules/modules/technology';
import type { Character } from '../character.ts';
import { friendsOf } from './embassy.ts';
import { civ, dip, isMerchant, minorsOf, nav, pol, powersOf, shipsOf, tec } from './parts.ts';
import { dispatch } from './voyage.ts';

/** Что держава ещё не открыла; одно на состояние и державу. */
const closed = new WeakMap<object, Map<PowerId, ReadonlySet<CellId>>>();
export function hidden(game: Game, power: PowerId): ReadonlySet<CellId> {
  const state = civ(game);
  const known = closed.get(state) ?? new Map<PowerId, ReadonlySet<CellId>>();
  closed.set(state, known);
  if (!known.has(power)) known.set(power, hiddenFrom(game.board, game.state.settings, state, power));
  return known.get(power)!;
}

/** Независимые племена, чью столицу держава открыла: только с ними можно иметь дело (Й14). */
export const knownTribes = (game: Game, power: PowerId): string[] =>
  minorsOf(game).filter((m) => tribesOnMap(game.state.settings).includes(m) && !(m in pol(game).colonies) && !hidden(game, power).has(capitalOf(pol(game), m)));

/** Закрытые морские зоны: за ними — земли, которых держава не видела. */
const closedZones = (game: Game, power: PowerId): ZoneId[] => seaZones(game.board).cells.flatMap((cells, i): ZoneId[] => (cells.some((c) => hidden(game, power).has(c)) ? [i + 1] : []));

/** Разведка моря ещё идёт. */
export const scouting = (game: Game, power: PowerId): boolean => closedZones(game, power).length > 0;

/** Купец на разведке плывёт к ближней закрытой зоне. */
export function scout(game: Game, power: PowerId, ship: Ship): Order[] {
  const far = (zone: ZoneId): number => stepsBetween(game.board, pol(game), power, placeOf(ship), zone) ?? Infinity;
  const goal = closedZones(game, power).sort((a, b) => far(a) - far(b) || a - b)[0];
  return goal === undefined ? [] : dispatch(game, power, [ship], goal);
}

/** С этого хода купец ищет Новый Свет. Кто дружит с племенами, плывёт позже: трюмы ему нужны для торговли, без неё он остаётся без денег. */
const SAIL = { raider: 4, friend: 8 };

/** Нужен ли державе Новый Свет: он есть на карте, а характер велит дружить с племенами или брать их земли. */
export const sails = (game: Game, character: Character): boolean => newWorld(game.state.settings).size > 0 && (character.tribes > 0 || !!character.cortes);

/** Купец на разведке, пока открыто не всё море; в этот ход он не возит ни товар, ни десант. */
export const scoutFor = (game: Game, power: PowerId, character: Character): Ship | undefined =>
  sails(game, character) && game.state.turn >= (character.tribes ? SAIL.friend : SAIL.raider) && scouting(game, power) ? shipsOf(game, power).find(isMerchant) : undefined;

/** Партия, в которой этого корабля будто нет: остальные решения хода его не трогают. */
export const withoutShip = (game: Game, ship: Ship): Game =>
  ({ ...game, state: { ...game.state, modules: { ...game.state.modules, navy: { ...nav(game), ships: nav(game).ships.filter((s) => s.id !== ship.id) } satisfies NavyState } } });

/** Кого бить без войны и куда нельзя: `tribes` — открытые независимые племена, с которыми бот не дружит; `shut` — область закрыта, или в ней есть чужая купленная земля, или она может быть на клетке, которой держава не видит (Й16, Й17). */
export interface Prey {
  readonly tribes: readonly string[];
  readonly shut: (to: ProvinceId) => boolean;
}

export function preyOf(game: Game, power: PowerId, character: Character): Prey {
  const overseas = newWorld(game.state.settings);
  if (!overseas.size) return { tribes: [], shut: () => false };
  const unseen = hidden(game, power);
  // Покупки на закрытых клетках `seenBy` не показывает, но кто мог купить, видно: у него посольство у племени и наука купца. Война с ним нападать разрешает.
  const buyers = new Map<string, boolean>();
  const bought = (tribe: string): boolean => {
    if (!buyers.has(tribe)) buyers.set(tribe, powersOf(game).some((p) => p !== power && merchantsOpen(tec(game), p) && missionOf(dip(game), p, tribe) === 'embassy' && !atWar(dip(game), power, p)));
    return buyers.get(tribe)!;
  };
  const tribal = tribesOnMap(game.state.settings);
  const shut = (to: ProvinceId): boolean => {
    if (!overseas.has(to)) return false;
    const { cells } = game.board.provinces.get(to)!;
    const owner = pol(game).owners[to] ?? '';
    return cells.every((c) => unseen.has(c)) || cells.some((c) => ![null, power].includes(lotOf(civ(game), c))) || (tribal.includes(owner) && cells.some((c) => unseen.has(c)) && bought(owner));
  };
  // Закрытая область на увиденном без хозяина, как ничья: `shut` нужен и тому, кто Новый Свет не ищет.
  if (!character.cortes) return { tribes: [], shut };
  const friends = friendsOf(game, power);
  // Доля «Кортеса» — первые племена карты: счёт не растёт, когда племя пало, и остальным остаётся с кем дружить.
  const share = tribesOnMap(game.state.settings).slice(0, character.cortes);
  return { tribes: knownTribes(game, power).filter((t) => share.includes(t) && !friends.includes(t)), shut };
}
