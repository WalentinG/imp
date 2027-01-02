// Война за морем: высадка занимает три хода — приплыть, встать у берега, атаковать. Взяв область, дальше бот идёт по суше.
import type { Game, Order, PowerId } from '@imp/rules';
import { portZone, type ProvinceId, type ZoneId } from '@imp/rules/board';
import { SHIPS } from '@imp/rules/content';
import { groundOf, type Regiment } from '@imp/rules/modules/army';
import { berthsAt, might, placeOf, speedOf, stepsBetween, type Ship } from '@imp/rules/modules/navy';
import { capitalOf } from '@imp/rules/modules/politics';
import { battleLimit } from '@imp/rules/modules/technology';
import { sharedFoes } from './aid.ts';
import { armyOf, fortIn, isFit, postedIn, takes } from './force.ts';
import { valueOf } from './council.ts';
import { affordable, homeOf, isMerchant, nav, neighboursOf, overland, pol, powersOf, provincesOf, shipsOf, tec } from './parts.ts';
import { isSoft } from './soft.ts';
import type { Prey } from './overseas.ts';
import { holds, locks } from './rear.ts';
import { seaworthy, squadron } from './squadron.ts';
import { isHorse, noRide } from './tactics.ts';
import { shoreOf } from './threat.ts';
import { dispatch, type Duty } from './voyage.ts';

export const berths = (ships: readonly Ship[]): number => ships.reduce((sum, s) => sum + SHIPS[s.kind].holds, 0);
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

export interface Landing {
  readonly to: ProvinceId;
  /** Победа и тогда, когда враг, увидев флот, за ход до удара стянет сюда все полки; малая страна своих не двигает. */
  readonly sure: boolean;
  readonly zone: ZoneId;
  readonly force: readonly Regiment[];
  /** Сколько из них хватает для верной победы; её нет — для победы над теми, кто стоит там сейчас. */
  readonly enough: number;
}

/** Ъ98: столько стоит ход пути: до берега вдвое дальше плывут за вдвое большим. */
const READY = 1;
/** Ъ98: неверная победа стоит такую долю верной. */
const DOUBT = 1 / 2;
/** Ъ185: а берег общего с союзником врага — во столько раз дороже. */
const TOGETHER = 3 / 2;

/** Ъ98: куда можно высадиться — области за морем, где `army` на `room` трюмах побеждает; сперва туда, где флот уже встал: цель, которая меняется каждый ход, до удара не доходит; потом — где победа верная, потом где ценность области (Ъ94) на ход пути больше. */
export function landings(game: Game, power: PowerId, foes: readonly (string | undefined)[], army: readonly Regiment[], room = berths(merchantsOf(game, power)), shut: (to: ProvinceId) => boolean = () => false): Landing[] {
  if (!room || !army.length) return [];
  const { owners } = pol(game);
  const dry = overland(game, power);
  const limit = battleLimit(tec(game), power);
  // Ъ83: высадке разгона нет (Ч45) — конница грузится последней.
  const force = [...army].sort((a, b) => Number(isHorse(a)) - Number(isHorse(b)) || a.losses - b.losses).slice(0, room);
  const known = foes.filter((f): f is string => f !== undefined);
  const set = (to: ProvinceId): number => Number(berthsAt(nav(game), power, to) > 0);
  const lead = merchantsOf(game, power)[0]!;
  const turns = (zone: ZoneId): number => Math.ceil((stepsBetween(game.board, pol(game), power, placeOf(lead), zone) ?? Infinity) / speedOf([lead]));
  // Ъ185: берег врага, с которым бьётся и союзник, милее: удар с двух сторон тянет его полки врозь.
  const shared = sharedFoes(game, power);
  // Ъ173: к беззащитной державе, до которой по суше идти через чужих, плывут и на своём материке.
  const beyond = known.filter((f) => isSoft(game, f) && !provincesOf(game, power).some((p) => neighboursOf(game.board, p).some((q) => owners[q] === f)));
  const plans = [...game.board.provinces.keys()].flatMap((to): (Landing & { gain: number })[] => {
    if (owners[to] === power || !foes.includes(owners[to]) || (dry.has(to) && !beyond.includes(owners[to] ?? '')) || shut(to)) return [];
    const zone = shoreOf(game, to);
    if (zone === null || stepsBetween(game.board, pol(game), power, 'home', zone) === null) return [];
    const posts = postedIn(game, to);
    const owner = owners[to];
    // Ъ83: в лес, горы, болото и на пики конница не плывёт.
    const troops = noRide(groundOf(game.board, to), fortIn(game, to), posts.filter(isFit)) ? force.filter((r) => !isHorse(r)) : force;
    const still = owner === undefined || !powersOf(game).includes(owner);
    const least = (won: (n: number) => boolean): number => Array.from({ length: Math.min(limit, troops.length) }, (_, i) => i + 1).find(won) ?? 0;
    const now = least((n) => takes(game, troops.slice(0, n), posts, to));
    if (!now) return [];
    // Ъ97: у державы считают бой против всех, кого она стянет.
    const firm = still ? now : least((n) => n >= now && takes(game, troops.slice(0, n), armyOf(game, owner), to));
    const sure = firm > 0;
    return [{ to, sure, zone, force: troops, enough: firm || now, gain: (valueOf(game, power, known, to) * (sure ? 1 : DOUBT) * (owner !== undefined && shared.includes(owner) ? TOGETHER : 1)) / (READY + turns(zone)) }];
  });
  return plans.sort((a, b) => set(b.to) - set(a.to) || b.gain - a.gain || a.to - b.to);
}
export const landing = (...args: Parameters<typeof landings>): Landing | null => landings(...args)[0] ?? null;

/** Ъ99: скольким берегам грозят разом и сколько полков высаживают хотя бы, если есть. */
const SHORES = 3;
const LEAST = 3;

/** Ъ97, Ъ99: кто куда плывёт. Победа верная — одна высадка. Нет — до трёх берегов одного врага у одной зоны, на каждый ровно столько трюмов, сколько хватит против тех, кто там сейчас: всех гарнизоном не прикрыть, а отбитый малый десант стоит дёшево — дома остаются целые полки, у пристани корабли. */
function fists(game: Game, plans: readonly Landing[], merchants: readonly Ship[], army: readonly Regiment[]): { aim: Landing; fleet: readonly Ship[] }[] {
  const aim = plans[0];
  if (!aim) return [];
  const { owners } = pol(game);
  // Кто уже держит этот берег, там и остаётся.
  const near = (to: ProvinceId, ships: readonly Ship[]): Ship[] => {
    const here = (s: Ship): number => Number(s.mission?.kind === 'landing' && s.mission.to === to);
    return [...ships].sort((a, b) => here(b) - here(a));
  };
  if (aim.sure) return [{ aim, fleet: carriers(near(aim.to, merchants), aim.enough) }];
  let left: readonly Ship[] = carriers(merchants, army.length);
  const all: { aim: Landing; fleet: readonly Ship[] }[] = [];
  for (const plan of plans.filter((p) => owners[p.to] === owners[aim.to] && p.zone === aim.zone).slice(0, SHORES)) {
    const fleet = carriers(near(plan.to, left), plan.enough);
    if (berths(fleet) < plan.enough) continue;
    left = left.filter((s) => !fleet.includes(s));
    all.push({ aim: plan, fleet });
  }
  return all;
}

/** Приказы флоту и десанту. `busy` — по суше уже есть дело: флоту везти некого. `rivals` — державы-враги, `enemies` — они и страны-враги; `prey` — племена, чьи земли берут без войны; `chest` — деньги на атаку. */
export function seaOrders(game: Game, power: PowerId, rivals: readonly PowerId[], enemies: readonly string[], army: readonly Regiment[], busy: boolean, prey: Prey, chest: number): Order[] {
  const gate = zoneOf(game, power);
  if (gate === null) return [];
  const merchants = merchantsOf(game, power);
  const raiders = shipsOf(game, power).reverse().filter((s) => !isMerchant(s));
  const home = homeOf(game, power);
  const orders: Order[] = [];

  /** Корабли врагов в зоне. */
  const guards = (zone: ZoneId | null): Ship[] => nav(game).ships.filter((s) => s.at !== undefined && s.at === zone && rivals.includes(s.owner));
  // Ъ148: где флот врага сильнее всего своего, туда десант не плывёт: купцы утонут вместе с полками.
  const convoy = might([...merchants, ...raiders.filter(seaworthy)]);
  const barred = (to: ProvinceId): boolean => prey.shut(to) || might(guards(shoreOf(game, to))) > convoy;
  const plans = busy ? [] : fists(game, landings(game, power, [undefined, ...enemies, ...prey.tribes], army, undefined, barred), merchants, army);
  const aim = plans[0]?.aim ?? null;
  // Ъ145: к берегу державы годные боевые корабли идут одним флотом с купцами, с тем же заданием: бьются вместе (Щ1), и трюмы их — тоже места.
  // Ъ185: десант идёт к одному врагу, а союзник бьётся с другим — боевые не с десантом, а запирают другого.
  // Ъ192: и запертый порт ради десанта не бросают.
  const other = aim && (sharedFoes(game, power).some((f) => f !== pol(game).owners[aim.to] && locks(game, power, f)) || rivals.some((r) => holds(game, r, raiders.filter(seaworthy)) && locks(game, power, r)));
  const escort = aim && !other && rivals.includes(pol(game).owners[aim.to] ?? '') ? [...plans[0]!.fleet, ...raiders.filter(seaworthy)] : [];
  // Ъ148: и вместе слабее врагов у берега — боевые туда не идут.
  if (aim && escort.length && might(escort) >= might(guards(aim.zone))) plans[0] = { aim, fleet: escort };
  // Против кого воюет флот: у кого высаживается, а когда полки уже идут по его земле — у чьей столицы стоит.
  const target = aim ? pol(game).owners[aim.to] : undefined;
  const foe = target !== undefined && rivals.includes(target) ? target : aim ? undefined : rivals.find((e) => merchants.some((s) => s.at !== undefined && s.at === zoneOf(game, e)));
  const front = aim?.zone ?? (foe ? zoneOf(game, foe) : null);
  /** Стеречь столицу врага, а если рядом его флот или столицы тут нет — искать корабли. */
  const siege = (enemy: PowerId, zone: ZoneId): Duty => (guards(zone).length || zoneOf(game, enemy) !== zone ? { kind: 'patrol' } : { kind: 'blockade', port: capitalOf(pol(game), enemy) });
  const fleet = aim ? plans.flatMap((p) => p.fleet) : merchants.filter((s) => s.at !== undefined && s.at === front);
  if (!aim && front !== null) orders.push(...dispatch(game, power, fleet, front, siege(foe!, front)));
  for (const plan of plans) orders.push(...dispatch(game, power, plan.fleet, plan.aim.zone, { kind: 'landing', to: plan.aim.to }));
  // Ъ99: полки ранены, плыть некому — флот ждёт у берега врага: через ход бьют снова, а гарнизон там тоже побит.
  const waits = ({ mission }: Ship): boolean => !busy && !aim && mission?.kind === 'landing' && rivals.includes(pol(game).owners[mission.to!] ?? '');
  orders.push(...dispatch(game, power, merchants.filter((s) => !fleet.includes(s) && !waits(s)), 'home'));
  if (aim) {
    let ready = affordable(game, power, army.filter((r) => r.province === home).sort((a, b) => a.losses - b.losses), chest);
    for (const { aim: { to }, fleet: ships } of plans) {
      // Мест — только на кораблях, которые остаются у берега: лишние в этот же ход уходят домой.
      const room = Math.min(berthsAt(nav(game), power, to), berths(ships), battleLimit(tec(game), power));
      const now = landings(game, power, [pol(game).owners[to]], ready, room, (p) => p !== to || prey.shut(p))[0];
      if (!now) continue;
      const force = now.force.slice(0, Math.max(now.enough, LEAST));
      ready = ready.filter((r) => !force.includes(r));
      orders.push({ power, order: 'attack', regiments: force.map((r) => r.id), to });
    }
    const far = army.filter((r) => r.province !== home).map((r) => r.id);
    if (far.length) orders.push({ power, order: 'march', regiments: far, to: home });
  }

  // Боевые без десанта: у столицы врага, где ждут купцы, — стеречь её; иначе — по своим делам (Ъ146–Ъ149).
  if (foe && front !== null && !aim) orders.push(...dispatch(game, power, raiders.filter(seaworthy), front, siege(foe, front)), ...dispatch(game, power, raiders.filter((s) => !seaworthy(s)), 'home'));
  else orders.push(...squadron(game, power, rivals, raiders.filter((s) => !fleet.includes(s))));
  return orders;
}
