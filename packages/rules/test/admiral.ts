// Бот-воин с флотом («Свод правил — флот», раздел 11, часть 8г): по суше воюет как warrior.ts, а на чужой остров высаживается.
// Высадка занимает три хода: приплыть, встать у берега, атаковать. Взяв область, дальше идёт по суше.
import { portZone, type ProvinceId, type ZoneId } from '../src/board/index.ts';
import { MAX_BIDS, SHIPS, type Good, type ShipKind, type TechId } from '../src/content/index.ts';
import { validate, type Game, type Order, type PowerId } from '../src/index.ts';
import type { Regiment } from '../src/modules/army/api.ts';
import { atWar, type DiplomacyState } from '../src/modules/diplomacy/api.ts';
import { berthsAt, holdsOf, type Ship } from '../src/modules/navy/api.ts';
import { might } from '../src/modules/navy/fleets.ts';
import { capitalOf, playing } from '../src/modules/politics/api.ts';
import { shipOpen } from '../src/modules/technology/api.ts';
import type { Lots } from '../src/modules/trade/api.ts';
import { dispatch, type Duty } from './fleetmoves.ts';
import { arm, nav, pol, shelf, tec } from './helpers.ts';
import { RESERVE, study } from './scholar.ts';
import { foodIncome, shipsOf, workersOf } from './steward.ts';
import { COUNCIL, WEAK, WISH, fit, provinceOf, warrior, wins } from './warrior.ts';

/** Сколько держать купцов — они и возят товар, и высаживают десант — и боевых кораблей. */
const MERCHANTS = 3;
const RAIDERS = 2;
/** С такой армией начинают войну: области за морем часто пустые, под одним фортом. */
const LEGION = 5;
/** Науки: шлюп раньше остального. */
const SEA_WISH: readonly TechId[] = [...(['superiorHullDesign', 'navigation'] as const), ...WISH];

const merchant = (s: Ship): boolean => SHIPS[s.kind].class === 'merchant';
const berths = (ships: readonly Ship[]): number => ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
const zoneOf = (game: Game, power: PowerId): ZoneId => portZone(game.board, capitalOf(pol(game), power))!;

/** Корабли по ролям; купцы — в том порядке, в каком их берут под десант: кто уже в море, потом новые. */
function roles(game: Game, power: PowerId): { merchants: Ship[]; raiders: Ship[] } {
  const own = nav(game).ships.filter((s) => s.owner === power).reverse();
  return { merchants: own.filter(merchant).sort((a, b) => Number(a.at === undefined) - Number(b.at === undefined)), raiders: own.filter((s) => !merchant(s)) };
}

/** Столько первых купцов, чтобы хватило мест на `n` полков; остальные дома и возят товар. */
function carriers(merchants: readonly Ship[], n: number): Ship[] {
  let count = 0;
  while (count < merchants.length && berths(merchants.slice(0, count)) < n) count++;
  return merchants.slice(0, count);
}

interface Plan {
  readonly to: ProvinceId;
  readonly zone: ZoneId;
  readonly force: readonly Regiment[];
  /** Сколько из них хватает для победы. */
  readonly enough: number;
}

/** Куда высадиться: в область, где `army` на `room` трюмах побеждает; столица лучше, потом та, к которой флот уже встал. */
function plan(game: Game, power: PowerId, foes: readonly (PowerId | undefined)[], army: readonly Regiment[], room: number): Plan | null {
  const { owners } = pol(game);
  const force = [...army].sort((a, b) => a.losses - b.losses).slice(0, room);
  const worth = (to: ProvinceId): number => (foes.some((f) => f && provinceOf(game, f) === to) ? 2 : 0) + (berthsAt(nav(game), power, to) ? 1 : 0);
  const least = (p: ProvinceId): number => {
    const posts = arm(game).filter((r) => r.province === p);
    return force.findIndex((_, i) => wins(game, force.slice(0, i + 1), posts, p)) + 1;
  };
  const to = [...game.board.provinces.keys()]
    .filter((p) => owners[p] !== power && foes.includes(owners[p]) && least(p) > 0)
    .sort((a, b) => worth(b) - worth(a) || a - b)[0];
  return to === undefined ? null : { to, zone: shoreOf(game, to), force, enough: least(to) };
}

/** Большая зона у берега области: на этой карте в неё выходит столица острова. */
const shoreOf = (game: Game, to: ProvinceId): ZoneId => portZone(game.board, game.board.provinces.get(to)!.town!)!;

/** Какой корабль построить: сперва под десант, потом боевой; на что хватает склада, людей и еды. */
function lay(game: Game, power: PowerId): ShipKind | null {
  const { merchants, raiders } = roles(game, power);
  const open = (kind: ShipKind): boolean => shipOpen(tec(game), power, kind);
  if (merchants.length < MERCHANTS) return 'carrack';
  return raiders.length < RAIDERS && open('sloop') ? 'sloop' : null;
}

function shipyard(game: Game, power: PowerId): { orders: Order[]; bids: Lots } {
  const kind = lay(game, power);
  if (!kind) return { orders: [], bids: {} };
  const own = shelf(game, power);
  const short = Object.entries(SHIPS[kind].cost).filter(([good, n]) => own[good as Good] < n);
  const eaters = workersOf(game, power) + shipsOf(game, power) + arm(game).filter((r) => r.owner === power).length;
  if (!short.length) return { orders: eaters < foodIncome(game, power) ? [{ power, order: 'build', kind, count: 1 }] : [], bids: {} };
  return { orders: [], bids: own.money > RESERVE ? Object.fromEntries(short.map(([good, n]) => [good, n - own[good as Good]])) : {} };
}

/** Приказы флоту и десанту, война и мир. `busy` — по суше уже есть дело: флоту везти некого. */
function wage(game: Game, power: PowerId, busy: boolean): Order[] {
  const diplomacy = game.state.modules.diplomacy as DiplomacyState;
  const others = playing(game.board, game.state.settings, pol(game)).filter((p) => p !== power);
  const enemies = others.filter((p) => atWar(diplomacy, power, p));
  const { merchants, raiders } = roles(game, power);
  const army = arm(game).filter((r) => r.owner === power && fit(r));
  const home = provinceOf(game, power);
  const port = army.filter((r) => r.province === home);
  const orders: Order[] = [];

  const aim = busy ? null : plan(game, power, [undefined, ...enemies], army, berths(merchants));
  // Против кого воюет флот: у кого высаживается, а когда полки уже идут по его земле — у чьей столицы стоит.
  const here = (zone: ZoneId): Ship[] => nav(game).ships.filter((s) => s.at === zone && enemies.includes(s.owner));
  const owner = aim && pol(game).owners[aim.to];
  const foe = aim ? owner : enemies.find((e) => merchants.some((s) => s.at === zoneOf(game, e)));
  const front = aim?.zone ?? (foe ? zoneOf(game, foe) : null);
  /** Стеречь столицу врага, а если рядом его флот или столицы тут нет — искать корабли. */
  const siege = (enemy: PowerId, zone: ZoneId): Duty => (here(zone).length || zoneOf(game, enemy) !== zone ? { kind: 'patrol' } : { kind: 'blockade', port: capitalOf(pol(game), enemy) });
  const fleet = aim ? carriers(merchants, aim.enough) : merchants.filter((s) => s.at !== undefined && s.at === front);
  if (front !== null) orders.push(...dispatch(game, power, fleet, front, aim ? { kind: 'landing', to: aim.to } : siege(foe!, front)));
  orders.push(...dispatch(game, power, merchants.filter((s) => !fleet.includes(s)), 'home'));
  if (aim) {
    const ready = plan(game, power, [pol(game).owners[aim.to]], port, berthsAt(nav(game), power, aim.to));
    const attack: Order | null = ready?.to === aim.to ? { power, order: 'attack', regiments: ready.force.map((r) => r.id), to: aim.to } : null;
    if (attack && validate(game, attack).ok) orders.push(attack); // Ч29: на поход нужны деньги
    const far = army.filter((r) => r.province !== home).map((r) => r.id);
    if (far.length) orders.push({ power, order: 'march', regiments: far, to: home });
  }

  // Боевые: к столице врага, а если флоту там делать нечего — в дозор у своей.
  const gate = zoneOf(game, power);
  if (!enemies.length) orders.push(...dispatch(game, power, raiders, 'home'));
  else if (foe && front !== null) orders.push(...dispatch(game, power, raiders, front, siege(foe, front)));
  else if (might(raiders) >= might(here(gate))) orders.push(...dispatch(game, power, raiders, gate, { kind: 'patrol' }));

  for (const enemy of enemies) if (army.length < WEAK || (!busy && !aim)) orders.push({ power, order: 'peace', to: enemy });
  if (!enemies.length && !busy && army.length >= LEGION && game.state.turn % COUNCIL === game.state.settings.powers.indexOf(power)) {
    const size = (p: PowerId): number => arm(game).filter((r) => r.owner === p).length;
    const victim = others.filter((p) => plan(game, power, [p], army, berths(merchants))).sort((a, b) => size(a) - size(b))[0];
    if (victim) orders.push({ power, order: 'war', to: victim });
  }
  return orders;
}

export function admiral(game: Game, power: PowerId): Order[] {
  const land = warrior(game, power, { attacks: false, spares: [], waits: () => true });
  const yard = shipyard(game, power);
  const holds = holdsOf(nav(game), power);
  const busy = land.some((o) => o.order === 'attack' || o.order === 'march');
  return [
    ...yard.orders,
    ...land.flatMap((order) => {
      if (order.order === 'research') return [];
      if (order.order !== 'trade') return [order];
      const offers = Object.fromEntries(Object.entries(order.offers as Lots).filter(([good]) => !(good in yard.bids)));
      // Все купцы в море — трюмов нет, и заявок тоже.
      const bids = Object.entries({ ...yard.bids, ...(order.bids as Lots) }).map(([good, n]) => [good, Math.min(n!, holds)] as const).filter(([, n]) => n > 0);
      return [{ ...order, bids: Object.fromEntries(bids.slice(0, MAX_BIDS)), offers }];
    }),
    ...study(game, power, shelf(game, power).money > RESERVE, SEA_WISH),
    ...wage(game, power, busy),
  ];
}
