// Война за морем: высадка занимает три хода — приплыть, встать у берега, атаковать. Взяв область, дальше бот идёт по суше.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { groundOf, type Regiment } from '@imp/rules/modules/army';
import { berthsAt, might, placeOf, speedOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { armyOf, fortIn, isFit, postedIn, takes, wins } from './force.ts';
import { affordable, homeOf, isMerchant, nav, overland, pol, powersOf, shipsOf } from './parts.ts';
import type { Prey } from './overseas.ts';
import { blockade } from './rear.ts';
import { isHorse } from './tactics.ts';
import { isHorse, noRide } from './tactics.ts';
import { shoreOf } from './threat.ts';
import { dispatch, type Duty } from './voyage.ts';

const berths = (ships: readonly Ship[]): number => ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
/** Зона, в которую выходит столица; null — моря рядом нет. */
const zoneOf = (game: Game, power: PowerId): ZoneId | null => portZone(game.board, capitalOf(pol(game), power));
/** Купцы — в том порядке, в каком их берут под десант: кто уже в море, потом новые. */
const merchantsOf = (game: Game, power: PowerId): Ship[] => shipsOf(game, power).reverse().filter(isMerchant).sort((a, b) => Number(a.at === undefined) - Number(b.at === undefined));

/** Столько первых купцов, чтобы хватило мест на `n` полков; остальные дома и возят товар. */
function carriers(merchants: readonly Ship[], n: number): Ship[] {
  let count = 0;
  while (count < merchants.length && berths(merchants.slice(0, count)) < n) count++;
  return merchants.slice(0, count);
}

interface Landing {
  readonly to: ProvinceId;
  /** Победа и тогда, когда враг, увидев флот, за ход до удара стянет сюда все полки; малая страна своих не двигает. */
  readonly sure: boolean;
  readonly zone: ZoneId;
  readonly force: readonly Regiment[];
  /** Сколько из них хватает для победы. */
  readonly enough: number;
}

/** Куда высадиться: в область за морем, где `army` на `room` трюмах побеждает; сперва туда, где флот уже встал, потом где победа верная, потом ближе всего к флоту, столица — при равном пути: цель, которая меняется каждый ход, до удара не доходит. */
export function landing(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], room = berths(merchantsOf(game, power)), shut: (to: ProvinceId) => boolean = () => false): Landing | null {
  if (!room || !army.length) return null;
  const { owners } = pol(game);
  const dry = overland(game, power);
  // Ъ80: высадке разгона нет (Ч45) — конница грузится последней.
  const force = [...army].sort((a, b) => Number(isHorse(a)) - Number(isHorse(b)) || a.losses - b.losses).slice(0, room);
  const capital = (to: ProvinceId): number => Number(foes.some((f) => f && homeOf(game, f) === to));
  const set = (to: ProvinceId): number => Number(berthsAt(nav(game), power, to) > 0);
  const lead = merchantsOf(game, power)[0]!;
  const turns = (zone: ZoneId): number => Math.ceil((stepsBetween(game.board, pol(game), power, placeOf(lead), zone) ?? Infinity) / speedOf([lead]));
  const plans = [...game.board.provinces.keys()].flatMap((to): Landing[] => {
    if (owners[to] === power || !foes.includes(owners[to]) || dry.has(to) || shut(to)) return [];
    const zone = shoreOf(game, to);
    if (zone === null || stepsBetween(game.board, pol(game), power, 'home', zone) === null) return [];
    const posts = postedIn(game, to);
    const owner = owners[to];
    // Ъ80: в лес, горы, болото и на пики конница не плывёт.
    const troops = noRide(groundOf(game.board, to), fortIn(game, to), posts.filter(isFit)) ? force.filter((r) => !isHorse(r)) : force;
    const sure = owner === undefined || !powersOf(game).includes(owner) || wins(game, troops, armyOf(game, owner), to);
    const enough = troops.findIndex((_, i) => takes(game, troops.slice(0, i + 1), posts, to)) + 1;
    return enough ? [{ to, sure, zone, force: troops, enough }] : [];
  });
  return plans.sort((a, b) => set(b.to) - set(a.to) || Number(b.sure) - Number(a.sure) || turns(a.zone) - turns(b.zone) || capital(b.to) - capital(a.to) || a.to - b.to)[0] ?? null;
}

/** Приказы флоту и десанту. `busy` — по суше уже есть дело: флоту везти некого. `rivals` — державы-враги, `enemies` — они и страны-враги; `prey` — племена, чьи земли берут без войны; `chest` — деньги на атаку. */
export function seaOrders(game: Game, power: PowerId, rivals: readonly PowerId[], enemies: readonly string[], army: readonly Regiment[], busy: boolean, prey: Prey, chest: number): Order[] {
  const gate = zoneOf(game, power);
  if (gate === null) return [];
  const merchants = merchantsOf(game, power);
  const raiders = shipsOf(game, power).reverse().filter((s) => !isMerchant(s));
  const home = homeOf(game, power);
  const orders: Order[] = [];

  const aim = busy ? null : landing(game, power, [undefined, ...enemies, ...prey.tribes], army, undefined, prey.shut);
  // Против кого воюет флот: у кого высаживается, а когда полки уже идут по его земле — у чьей столицы стоит.
  const here = (zone: ZoneId): Ship[] => nav(game).ships.filter((s) => s.at === zone && rivals.includes(s.owner));
  const target = aim ? pol(game).owners[aim.to] : undefined;
  const foe = target !== undefined && rivals.includes(target) ? target : aim ? undefined : rivals.find((e) => merchants.some((s) => s.at !== undefined && s.at === zoneOf(game, e)));
  const front = aim?.zone ?? (foe ? zoneOf(game, foe) : null);
  /** Стеречь столицу врага, а если рядом его флот или столицы тут нет — искать корабли. */
  const siege = (enemy: PowerId, zone: ZoneId): Duty => (here(zone).length || zoneOf(game, enemy) !== zone ? { kind: 'patrol' } : { kind: 'blockade', port: capitalOf(pol(game), enemy) });
  const fleet = aim ? carriers(merchants, aim.enough) : merchants.filter((s) => s.at !== undefined && s.at === front);
  if (front !== null) orders.push(...dispatch(game, power, fleet, front, aim ? { kind: 'landing', to: aim.to } : siege(foe!, front)));
  orders.push(...dispatch(game, power, merchants.filter((s) => !fleet.includes(s)), 'home'));
  if (aim) {
    // Мест — только на кораблях, которые остаются у берега: лишние в этот же ход уходят домой.
    const ready = landing(game, power, [pol(game).owners[aim.to]], affordable(game, power, army.filter((r) => r.province === home).sort((a, b) => a.losses - b.losses), chest), Math.min(berthsAt(nav(game), power, aim.to), berths(fleet)), prey.shut);
    if (ready?.to === aim.to) orders.push({ power, order: 'attack', regiments: ready.force.map((r) => r.id), to: aim.to });
    const far = army.filter((r) => r.province !== home).map((r) => r.id);
    if (far.length) orders.push({ power, order: 'march', regiments: far, to: home });
  }

  // Боевые: с десантом, без него — запереть столицу врага (Ъ80), а если он на море сильнее — в дозор у своей.
  const chase = foe && front !== null ? null : blockade(game, power, rivals, raiders);
  if (!rivals.length) orders.push(...dispatch(game, power, raiders, 'home'));
  else if (foe && front !== null) orders.push(...dispatch(game, power, raiders, front, siege(foe, front)));
  else if (chase) orders.push(...chase);
  else if (might(raiders) >= might(here(gate))) orders.push(...dispatch(game, power, raiders, gate, { kind: 'patrol' }));
  return orders;
}
