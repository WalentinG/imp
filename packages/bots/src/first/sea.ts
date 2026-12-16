// Война за морем: высадка занимает три хода — приплыть, встать у берега, атаковать. Взяв область, дальше бот идёт по суше.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { berthsAt, might, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { postedIn, wins } from './force.ts';
import { homeOf, isMerchant, nav, overland, pol, shipsOf } from './parts.ts';
import { dispatch, type Duty } from './voyage.ts';

const berths = (ships: readonly Ship[]): number => ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
/** Зона, в которую выходит столица; null — моря рядом нет. */
const zoneOf = (game: Game, power: PowerId): ZoneId | null => portZone(game.board, capitalOf(pol(game), power));
/** Зона у берега области: в неё выходит её город. */
function shoreOf(game: Game, to: ProvinceId): ZoneId | null {
  const { town } = game.board.provinces.get(to)!;
  return town === null ? null : portZone(game.board, town);
}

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
  readonly zone: ZoneId;
  readonly force: readonly Regiment[];
  /** Сколько из них хватает для победы. */
  readonly enough: number;
}

/** Куда высадиться: в область за морем, где `army` на `room` трюмах побеждает; столица лучше, потом та, к которой флот уже встал. */
export function landing(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], room = berths(merchantsOf(game, power))): Landing | null {
  if (!room || !army.length) return null;
  const { owners } = pol(game);
  const dry = overland(game, power);
  const force = [...army].sort((a, b) => a.losses - b.losses).slice(0, room);
  const worth = (to: ProvinceId): number => (foes.some((f) => f && homeOf(game, f) === to) ? 2 : 0) + (berthsAt(nav(game), power, to) ? 1 : 0);
  const plans = [...game.board.provinces.keys()].flatMap((to): Landing[] => {
    if (owners[to] === power || !foes.includes(owners[to]) || dry.has(to)) return [];
    const zone = shoreOf(game, to);
    if (zone === null || stepsBetween(game.board, pol(game), power, 'home', zone) === null) return [];
    const posts = postedIn(game, to);
    const enough = force.findIndex((_, i) => wins(game, force.slice(0, i + 1), posts, to)) + 1;
    return enough ? [{ to, zone, force, enough }] : [];
  });
  return plans.sort((a, b) => worth(b.to) - worth(a.to) || a.to - b.to)[0] ?? null;
}

/** Приказы флоту и десанту. `busy` — по суше уже есть дело: флоту везти некого. `rivals` — державы-враги. */
export function seaOrders(game: Game, power: PowerId, rivals: readonly PowerId[], army: readonly Regiment[], busy: boolean): Order[] {
  const gate = zoneOf(game, power);
  if (gate === null) return [];
  const merchants = merchantsOf(game, power);
  const raiders = shipsOf(game, power).reverse().filter((s) => !isMerchant(s));
  const home = homeOf(game, power);
  const orders: Order[] = [];

  const aim = busy ? null : landing(game, power, [undefined, ...rivals], army);
  // Против кого воюет флот: у кого высаживается, а когда полки уже идут по его земле — у чьей столицы стоит.
  const here = (zone: ZoneId): Ship[] => nav(game).ships.filter((s) => s.at === zone && rivals.includes(s.owner));
  const foe = aim ? pol(game).owners[aim.to] : rivals.find((e) => merchants.some((s) => s.at !== undefined && s.at === zoneOf(game, e)));
  const front = aim?.zone ?? (foe ? zoneOf(game, foe) : null);
  /** Стеречь столицу врага, а если рядом его флот или столицы тут нет — искать корабли. */
  const siege = (enemy: PowerId, zone: ZoneId): Duty => (here(zone).length || zoneOf(game, enemy) !== zone ? { kind: 'patrol' } : { kind: 'blockade', port: capitalOf(pol(game), enemy) });
  const fleet = aim ? carriers(merchants, aim.enough) : merchants.filter((s) => s.at !== undefined && s.at === front);
  if (front !== null) orders.push(...dispatch(game, power, fleet, front, aim ? { kind: 'landing', to: aim.to } : siege(foe!, front)));
  orders.push(...dispatch(game, power, merchants.filter((s) => !fleet.includes(s)), 'home'));
  if (aim) {
    const ready = landing(game, power, [pol(game).owners[aim.to]], army.filter((r) => r.province === home), berthsAt(nav(game), power, aim.to));
    if (ready?.to === aim.to) orders.push({ power, order: 'attack', regiments: ready.force.map((r) => r.id), to: aim.to });
    const far = army.filter((r) => r.province !== home).map((r) => r.id);
    if (far.length) orders.push({ power, order: 'march', regiments: far, to: home });
  }

  // Боевые: к столице врага, а если флоту там делать нечего — в дозор у своей.
  if (!rivals.length) orders.push(...dispatch(game, power, raiders, 'home'));
  else if (foe && front !== null) orders.push(...dispatch(game, power, raiders, front, siege(foe, front)));
  else if (might(raiders) >= might(here(gate))) orders.push(...dispatch(game, power, raiders, gate, { kind: 'patrol' }));
  return orders;
}
