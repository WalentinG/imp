// Война воина: что брать с суши и с моря и кому ради этого объявить войну. Бой считается заранее.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { DEFEND_RELATION } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { lotOf } from '@imp/rules/modules/civilians';
import { atWar, missionOf, relationOf } from '@imp/rules/modules/diplomacy';
import { hostOf, newWorld, tribesOnMap } from '@imp/rules/modules/politics';
import { armyOf, isFit, wins } from '../first/force.ts';
import { landOrders } from '../first/land.ts';
import { civ, dip, homeOf, pol, powersOf, regimentsOf, shelf } from '../first/parts.ts';
import { hidden, valid } from './common.ts';
import { embark, homeward, landing, transports, type Landing } from './landing.ts';
import { scouting, scoutOf } from './scout.ts';

/** Сильнее побитые полки лечатся дома. */
const TIRED = 60;
/** Столько десантов разом. */
const PRONGS = 3;
/** Чего стоит область: Старый Свет идёт в победу, племя — только земля. */
const OLD = 6;
const TRIBE = 1;
/** Столько долларов казны павшей державы стоят одной области. */
const PURSE = 4000;

/** С кем нужна война, чтобы взять область (Й16, Й17, Й43); null — её не взять вовсе: она не открыта или в ней чужая земля. */
function foesAt(game: Game, power: PowerId, to: ProvinceId): string[] | null {
  const owner = pol(game).owners[to];
  if (owner === undefined) return [];
  const host = hostOf(pol(game), owner);
  if (host === power || host !== owner) return null;
  const { cells } = game.board.provinces.get(to)!;
  if (cells.every((c) => hidden(game, power).has(c))) return null;
  const foreign = cells.some((c) => ![null, power].includes(lotOf(civ(game), c)));
  if (tribesOnMap(game.state.settings).includes(owner)) return foreign ? null : [];
  return foreign ? null : [owner];
}

/** За эту страну вступятся (Ы24): напасть на неё — подарить её заступнику (Ы25). */
const defended = (game: Game, power: PowerId, country: string): boolean =>
  powersOf(game).some((p) => p !== power && missionOf(dip(game), p, country) === 'embassy' && relationOf(dip(game), p, country) >= DEFEND_RELATION);

/** Сколько полков оставить дома, чтобы столицу не взял никто из врагов. */
function guard(game: Game, power: PowerId, rivals: readonly PowerId[], army: readonly Regiment[]): number {
  let n = 0;
  while (n < army.length && rivals.some((r) => wins(game, armyOf(game, r), army.slice(0, n), homeOf(game, power)))) n++;
  return n;
}

/** `legion` — с какой армией начинать новую войну. */
export function campaign(game: Game, power: PowerId, legion: number): Order[] {
  const own: Regiment[] = regimentsOf(game, power).filter(isFit);
  const state = dip(game);
  const enemies = [...new Set(state.wars.filter((w) => w.includes(power)).map(([a, b]) => (a === power ? b : a)))];
  const rivals = powersOf(game).filter((p) => enemies.includes(p));
  const home = homeOf(game, power);
  const stay = own.slice(0, guard(game, power, rivals, own));
  const army = own.filter((r) => r.losses <= TIRED && !stay.includes(r));
  const overseas = newWorld(game.state.settings);

  const land = landOrders(game, power, enemies, [], army);
  const busy = land.find((o) => o.order === 'attack');
  /** `fresh` — можно ли начинать ещё одну войну с державой, пока идёт прежняя. */
  const worth = (fresh: boolean) => (to: ProvinceId): number => {
    const foes = foesAt(game, power, to);
    const [foe] = foes ?? [];
    if (!foes || (foe !== undefined && !atWar(state, power, foe) && (army.length < legion || (!fresh && rivals.length > 0 && powersOf(game).includes(foe))))) return 0;
    if (foe !== undefined && !atWar(state, power, foe) && defended(game, power, foe)) return 0;
    if (overseas.has(to)) return foe === undefined ? TRIBE : 0;
    return OLD + (foe !== undefined && homeOf(game, foe) === to && powersOf(game).includes(foe) ? Math.max(0, shelf(game, foe).money) / PURSE : 0);
  };
  // Дело на суше своим чередом, остальные полки — десантами, пока хватает полков, кораблей и целей.
  const sent = new Set(busy ? (busy.regiments as string[]) : []);
  let pool = army.filter((r) => !sent.has(r.id));
  // Каракка на разведке в десант не идёт.
  const scout = scouting(game, power) ? scoutOf(game, power) : undefined;
  let ships = transports(game, power).filter((s) => s !== scout);
  const aims: Landing[] = [];
  const taken = (to: ProvinceId): boolean => aims.some((a) => a.to === to) || busy?.to === to;
  while (aims.length < PRONGS) {
    const best = (fresh: boolean): Landing | null => landing(game, power, pool, ships, (to) => (taken(to) ? 0 : worth(fresh)(to)));
    const usual = best(false);
    // Прежний враг не по зубам, а брать больше нечего, кроме племён, — воин ищет другого.
    const aim = (usual && !overseas.has(usual.to)) || !rivals.length ? usual : (best(true) ?? usual);
    if (!aim) break;
    aims.push(aim);
    pool = pool.filter((r) => !aim.force.includes(r));
    ships = ships.filter((s) => !aim.fleet.includes(s));
  }
  const prey = [...new Set(aims.flatMap((aim) => foesAt(game, power, aim.to) ?? []))].filter((f) => !atWar(state, power, f));
  const orders = [
    ...land.filter((o) => busy || !aims.length || o.order !== 'march'),
    ...aims.flatMap((aim) => embark(game, power, aim)),
    ...homeward(game, power, ships),
    ...prey.map((to) => ({ power, order: 'war', to })),
    ...enemies.filter((e) => !aims.some((aim) => pol(game).owners[aim.to] === e)).map((to) => ({ power, order: 'peace', to })),
  ];
  const back = stay.filter((r) => r.province !== home).map((r) => r.id);
  if (back.length) orders.push({ power, order: 'march', regiments: back, to: home });
  return valid(game, orders);
}
