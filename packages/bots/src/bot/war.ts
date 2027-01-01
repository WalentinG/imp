// Ход войны: оборона, удары, десант, мир и война. Когда объявлять — declare.ts; сами удары — land.ts и sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type Bundle } from '@imp/rules/content';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { atWar } from '@imp/rules/modules/diplomacy';
import type { Ship } from '@imp/rules/modules/navy';
import type { Character } from '../character.ts';
import { WEAK, armyOf, isFit } from './force.ts';
import { strikeOn, sunk, truces } from './peace.ts';
import { campaign, muster } from './campaign.ts';
import { council, fronted } from './council.ts';
import { defence } from './defence.ts';
import { byWorth, garrison, homeGuard, take, type Posts } from './garrison.ts';
import { quarry } from './hunt.ts';
import { landTarget } from './land.ts';
import { leagueOf } from './league.ts';
import { menace } from './leader.ts';
import { newest } from './roster.ts';
import { preyOf, withoutShip, type Prey } from './overseas.ts';
import { affords, arm, dip, homeOf, islander, minorsOf, neighboursOf, pol, powersOf, regimentsOf, shelf, shipsOf, tec } from './parts.ts';
import { reinforce, strikes } from './strikes.ts';
import { landing, seaOrders } from './sea.ts';
import { conqueror, squeezes } from './rear.ts';
import type { Sign } from './stance.ts';
import { strangers } from './threat.ts';
import { expedition, sharedFoes } from './aid.ts';
import { answers } from './pledge.ts';
import { declare, spares } from './declare.ts';

/** Ъ77, Ъ107: деньги на атаки этого хода (Ч29) откладывают раньше прочих трат, но только на полки, которые в этот ход могут ударить: стоят у области врага, у ничьей или у племени, которое берут без войны, либо в столице, когда корабли держат высадку. На остальных денег не держат: казна, запертая под поход, которого нет, оставляет хозяйство без оборота. В долг не атакуют. */
export function warChest(game: Game, power: PowerId, character: Character): number {
  const { owners } = pol(game);
  const foes = [...powersOf(game), ...minorsOf(game)].filter((p) => p !== power && atWar(dip(game), power, p));
  const tribes = preyOf(game, power, character).tribes;
  const open = (to: ProvinceId): boolean => owners[to] === undefined || foes.includes(owners[to]) || tribes.includes(owners[to]);
  const afloat = shipsOf(game, power).some((s) => s.mission?.kind === 'landing');
  const home = homeOf(game, power);
  const near = armyOf(game, power).filter((r) => (afloat && r.province === home) || neighboursOf(game.board, r.province).some(open));
  // Денег меньше, чем на удар тремя полками, — удара не будет: их не запирают.
  const money = shelf(game, power).money;
  return money < attackCost(tec(game), power, near.slice(0, WEAK)) ? 0 : Math.min(money, attackCost(tec(game), power, near));
}

interface Field {
  readonly posts: Posts;
  readonly land: readonly Order[];
  /** Полки не из гарнизонов. */
  readonly strike: readonly Regiment[];
  readonly sorties: readonly Order[];
  readonly ships: readonly Ship[];
  readonly calm: Game;
  /** Собирать ли полки без дела в кулак (Ъ96). */
  readonly idle: boolean;
}
type Plan = (game: Game, power: PowerId, rivals: readonly PowerId[], enemies: readonly string[], army: readonly Regiment[], prey: Prey, character: Character, chest: number) => Field;

/** Ъ94: война с державой, у которой с нами граница: полки делит военный совет. */
const front: Plan = (game, power, rivals, enemies, army, prey, _, chest) => {
  const { orders: sorties, ships, calm } = defence(game, power, rivals, []);
  const { posts, attacks } = council(calm, power, rivals, [...enemies, ...prey.tribes], army, prey.shut, chest);
  const strike = army.filter((r) => ![...posts.values()].some((post) => post.includes(r)));
  return { posts, land: reinforce(game, power, attacks, strike, chest), strike, sorties, ships, calm, idle: true };
};

/** Мир, война с малой страной или с державой за морем: сперва оборона, потом удары тем, что осталось. */
const quiet: Plan = (game, power, rivals, enemies, army, prey, character, chest) => {
  const { posts, orders: sorties, ships, calm } = defence(game, power, rivals, army);
  const strike = army.filter((r) => ![...posts.values()].some((post) => post.includes(r)));
  // Ъ12: столицу от всех, кто достаёт, держат раньше, чем бьют.
  const home = [...garrison(game, power, strangers(game, power), strike, [homeOf(game, power)]).values()].flat();
  const field = strike.filter((r) => !home.includes(r));
  const land = reinforce(game, power, strikes(game, power, [...enemies, ...prey.tribes], field, prey.shut, chest, character.raid), field, chest);
  return { posts, land, strike, sorties, ships, calm, idle: false };
};

/** Ъ187: будет ли чем бить и на следующий ход, когда часть полков встанет в гарнизоны от нового врага: иначе бот сам тут же попросит мира (Ъ102), а через ход объявит войну снова. Страна в ответ не бьёт (Ъ93), блокаде полки не нужны (Ъ80). */
function lasts(game: Game, power: PowerId, to: string, rivals: readonly PowerId[], enemies: readonly string[], army: readonly Regiment[], prey: Prey, character: Character, chest: number, signs: readonly Sign[]): boolean {
  if (powersOf(game).includes(to) && sunk(game, power, to, signs)) return false;
  if (!powersOf(game).includes(to) || ((character.choke || conqueror(game, to)) && squeezes(game, power, to))) return true;
  const state = dip(game);
  // В ход объявления поход уже собрался у цели (Ъ101): считают с этого места.
  const plan = campaign(game, power, [to], army);
  const moved = (r: Regiment): Regiment => (plan?.force.some((f) => f.id === r.id) ? { ...r, province: plan.from } : r);
  const next: Game = { ...game, state: { ...game.state, modules: { ...game.state.modules, diplomacy: { ...state, wars: [...state.wars, [power, to]] }, army: { ...(game.state.modules.army as object), regiments: arm(game).map(moved) } } } };
  const { strike, land } = (fronted(next, power, [...rivals, to]) ? front : quiet)(next, power, [...rivals, to], [...enemies, to], army.map(moved), prey, character, chest);
  return land.some((o) => o.order === 'attack' && pol(game).owners[o.to as ProvinceId] === to) || (strike.length >= WEAK && strikeOn(next, power, to, strike));
}

/** Улучшение полка, переходы, атаки, флот, мир и война; `chest` — сколько денег можно отдать за атаки. */
export function warfare(game: Game, power: PowerId, left: Game | null, character: Character, signs: readonly Sign[], chest: number): Order[] {
  const rivals = powersOf(game).filter((p) => p !== power && atWar(dip(game), power, p));
  const leader = menace(game, power);
  const enemies = [...rivals, ...minorsOf(game).filter((m) => atWar(dip(game), power, m))];
  // В мирное время по полку за ход — в новый вид; `left` — партия с остатком склада, null — материалы заняты стройкой.
  const better = enemies.length || !left ? undefined : regimentsOf(game, power).find((r) => {
    const kind = newest(game, power, REGIMENTS[r.kind].arm) ?? r.kind;
    const { cloth: _, ...cost } = REGIMENTS[kind].cost as Bundle;
    return kind !== r.kind && affords(left, power, cost);
  });
  const army = regimentsOf(game, power).filter((r) => isFit(r) && r !== better);

  const known = preyOf(game, power, character);
  const spared = spares(game);
  const own = { ...known, shut: (to: ProvinceId): boolean => known.shut(to) || spared(to) };
  // Ъ100: пока у врага есть куда высадиться, ни племён, ни ничьей земли не берут: иначе войско и флот каждый ход зовут то туда, то сюда.
  const busyAtSea = enemies.length > 0 && !fronted(game, power, enemies) && landing(game, power, enemies, army, undefined, own.shut) !== null;
  const prey = busyAtSea ? { tribes: [], shut: (to: ProvinceId): boolean => own.shut(to) || pol(game).owners[to] === undefined } : own;
  // Ъ128: без денег на удар десант не ударит — купцы не уходят в море, а возят товар: выручка и есть следующий поход.
  const broke = shelf(game, power).money < attackCost(tec(game), power, army.slice(0, WEAK));
  // Ъ185: у границы воюют с одним, а союзник бьётся с другим, за морем, — часть войска плывёт к нему.
  const beyond = (to: ProvinceId): boolean => own.shut(to) || pol(game).owners[to] === undefined;
  const called = sharedFoes(game, power).filter((f) => !fronted(game, power, [f]));
  const trip = broke || signs.includes('capital') || !fronted(game, power, rivals) ? [] : expedition(game, power, called, army, beyond);
  const field = army.filter((r) => !trip.includes(r));
  const { posts, land, strike, sorties, ships, calm, idle } = (fronted(game, power, rivals) ? front : quiet)(game, power, rivals, enemies, field, prey, character, Math.max(0, chest - attackCost(tec(game), power, trip)));
  const guard = !islander(game, power) ? [] : homeGuard(game, power, strike);
  const purse = chest - attackCost(tec(game), power, army.filter((r) => land.some((o) => o.order === 'attack' && (o.regiments as string[]).includes(r.id))));
  const waters = ships.reduce(withoutShip, game);
  const sea = trip.length
    ? seaOrders(waters, power, rivals, called, trip, false, { tribes: [], shut: beyond }, purse)
    : seaOrders(waters, power, rivals, enemies, strike.filter((r) => !guard.includes(r)), land.length > 0 || broke, prey, purse);
  const busy = new Set([...land, ...sea].flatMap((o) => (o.regiments ?? []) as string[]));
  const willed = (rivals.length ? land.length : land.some((o) => o.order === 'attack' && powersOf(game).includes(pol(game).owners[o.to as ProvinceId] ?? ''))) || (rivals.length ? enemies : []).some((e) => landTarget(game, power, [e], army) || landing(game, power, [e], army)?.sure) ? [] : declare(game, power, army, character, enemies).filter(({ to }) => lasts(game, power, to as string, rivals, enemies, army, prey, character, chest, signs));
  // Ъ124: малую страну берут и на войне с державой: в ответ она не бьёт (Ъ93).
  const hunted = signs.length ? undefined : quarry(game, power, army, enemies, prey.shut);
  // Ъ133: в сговоре против растущего войну объявляют все разом, хотя бы денег хватало лишь на один удар и шла другая война.
  const league = leagueOf(game);
  const sworn = league?.members.includes(power) && !broke && !signs.includes('capital') && !enemies.includes(league.foe) ? league.foe : undefined;
  const wars = [...willed, ...[hunted, sworn].filter((to) => to !== undefined && !willed.some((o) => o.to === to)).map((to) => ({ power, order: 'war', to: to! }))];
  // Ъ101: в ход объявления войско уже идёт к цели; Ъ106: на войне у границы полки без дела идут к следующей цели.
  // Ъ185: и в ход ответа на вызов — к тому, на кого зовут.
  const joined = answers(game, power);
  const aims = idle ? [...enemies, ...prey.tribes, ...joined] : [...wars.map((o) => o.to as string), ...joined].filter((to) => campaign(game, power, [to], army, prey.shut));
  const home = homeOf(game, power);
  const loose = strike.filter((r) => !busy.has(r.id));
  // Кому дела не нашлось — в гарнизоны от всех, кто достаёт, а не только от врагов (Ъ12): сперва столица, потом сбор к цели, потом остальные области.
  const watch = garrison(calm, power, strangers(game, power), loose, [home].filter((p) => !posts.has(p)));
  const kept = new Set([...watch.values()].flat().map((r) => r.id));
  const idlers = loose.filter((r) => !kept.has(r.id));
  const camp = aims.length ? muster(game, power, aims, idlers, prey.shut) : null;
  const rest: Posts = camp !== null ? new Map([[camp, idlers]]) : garrison(calm, power, strangers(game, power), idlers, byWorth(game, power).filter((p) => !posts.has(p) && p !== home));
  return [
    ...(better ? [{ power, order: 'upgrade', regiments: [better.id] }] : []),
    ...take(power, posts),
    ...take(power, watch),
    ...take(power, rest),
    ...land,
    ...sorties,
    ...sea,
    ...truces(game, power, enemies, strike, character, signs, leader, land),
    ...wars,
  ];
}
