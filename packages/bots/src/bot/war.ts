// Война и мир: когда объявлять, с кем мириться; сами удары — land.ts и sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type Bundle } from '@imp/rules/content';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import type { Ship } from '@imp/rules/modules/navy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import type { Character } from '../character.ts';
import { WEAK, armyOf, isFit } from './force.ts';
import { truces } from './peace.ts';
import { campaign, muster } from './campaign.ts';
import { council, fronted } from './council.ts';
import { defence } from './defence.ts';
import { byWorth, garrison, homeGuard, take, type Posts } from './garrison.ts';
import { quarry, sparedMinors } from './hunt.ts';
import { landTarget } from './land.ts';
import { leagueOf } from './league.ts';
import { beset, menace, pinnedBy, risingOf } from './leader.ts';
import { newest } from './roster.ts';
import { appeal } from './path.ts';
import { preyOf, withoutShip, type Prey } from './overseas.ts';
import { affords, dip, homeOf, islander, minorsOf, neighboursOf, overland, pol, powersOf, regimentsOf, shelf, shipsOf, tec } from './parts.ts';
import { reinforce, strikes } from './strikes.ts';
import { landing, landings, seaOrders } from './sea.ts';
import { conqueror, squeezes, tied } from './rear.ts';
import type { Sign } from './stance.ts';
import { strangers, strengthOf } from './threat.ts';

/** Кому воевать только морем, тому хватает армии меньше на столько полков: пустую область под одним фортом берут и пятеро. Остальным — нет: иначе на остров весь материк нападает раньше, чем друг на друга. */
const LIGHTER = 2;

/** Ъ64: с этой доли своего срока бот уже воюет с соседом по суше, которого берёт наверняка. */
const EARLY = 2 / 5;
/** Ъ64, Ъ76: во столько раз сильнее надо быть, чтобы раньше срока напасть на державу. */
const TWICE = 2;
/** Ъ76: с такой армией плывут к слабому, не дожидаясь своего срока и порога. */
const RAIDERS = 4;

/** Ъ101: денег к объявлению войны — на столько походов: на первый удар и на следующий за ним. */
const FOLLOW = 2;

/** Ъ86: до этого хода столиц держав не берут: проигравший в начале ещё может подняться. */
const GRACE = 25;
const spares = (game: Game) => (to: ProvinceId): boolean => game.state.turn < GRACE && powersOf(game).some((p) => homeOf(game, p) === to);

/** Одна война за раз, и только с тем, кто слабее: союзники в счёт с обеих сторон (Ъ9, Ъ10), — и у кого есть что взять: сосед, а нет его — страна или держава за морем. Вторую войну начинают, только если `enemies` не достать, а победа за морем верная. Союзников и друзей бот не трогает. Есть лидер — из держав бьют только его и раньше малых стран (Ъ23), но и против него нужен перевес (Ъ24). */
function declare(game: Game, power: PowerId, army: readonly Regiment[], character: Character, enemies: readonly string[]): Order[] {
  if (game.state.turn < EARLY * character.since) return [];
  const early = game.state.turn < character.since;
  const spared = [power, ...enemies, ...alliesOf(dip(game), power), ...sparedMinors(game, power)];
  const weaker = (p: string): boolean => !spared.includes(p) && strengthOf(game, power) + tied(game, power, p) > strengthOf(game, p);
  const leader = menace(game, power);
  // Ъ86: натиск меряет не всю силу державы, а бой за область: хватает и равных полков.
  const bold = (p: string): boolean => !!character.rush && !spared.includes(p) && army.length >= RAIDERS && army.length >= armyOf(game, p).length;
  const rivals = powersOf(game).filter((p) => (weaker(p) || bold(p)) && (!leader || p === leader));
  // Расчётливый берёт сперва того, кто уже воюет (Ъ19). При равной силе — по месту столицы, а не по номеру в списке.
  // Ъ89: растущего бьют раньше прочих; Ъ90: того, с кем уже воюет союзник, — следом; хищник — сперва малых (Ъ86).
  const rising = character.press ? risingOf(game) : null;
  // Ъ133: растущего, который уже связан другой войной, бьют и без повадки: слабый не лезет один, а присоединяется.
  const joint = beset(game, power);
  const pinned = (p: string): boolean => !!character.pincer && rivals.includes(p) && alliesOf(dip(game), power).some((a) => atWar(dip(game), a, p));
  const first = (p: string): number => (p === rising ? 4 : 0) + (p === joint ? 3 : 0) + (pinned(p) ? 2 : 0) + (character.minorsFirst && !rivals.includes(p) ? 1 : 0);
  const shut = spares(game);
  // Ъ101: войну — только под готовый удар: цель, состав, который возьмёт её, даже когда враг стянет к ней все полки, и деньги на поход (Ч29).
  const purse = shelf(game, power).money;
  const struck = (p: string): boolean => {
    const guard = powersOf(game).includes(p) ? garrison(game, power, [p], army, [homeOf(game, power)]).get(homeOf(game, power)) ?? [] : [];
    // Полки врага, занятые другими державами, к цели не придут (Ъ79, Ъ90).
    // Ъ134: растущий стережёт много земли — к цели он стянет не больше половины полков, а связана половина другой войной — никого.
    const tiedUp = pinnedBy(game, power, p);
    const half = armyOf(game, p).length / 2;
    const pinned = p !== risingOf(game) ? tiedUp : tiedUp >= half ? Infinity : Math.floor(half);
    return !!campaign(game, power, [p], army.filter((r) => !guard.includes(r)), shut, purse / FOLLOW, pinned);
  };
  const paid = (p: string): boolean => { const plan = landing(game, power, [p], army, undefined, shut); return !!plan && attackCost(tec(game), power, plan.force.slice(0, plan.enough)) <= purse; };
  const busy = (p: string): number => Number(character.sly && powersOf(game).some((q) => q !== p && atWar(dip(game), q, p)));
  const weakest = (list: string[]): string | undefined => list.sort((a, b) => Number(b === leader) - Number(a === leader) || first(b) - first(a) || busy(b) - busy(a) || appeal(game, power, b) - appeal(game, power, a) || strengthOf(game, a) - strengthOf(game, b) || homeOf(game, a) - homeOf(game, b))[0];
  // Й16: племени войну не объявляют.
  const tribes = tribesOnMap(game.state.settings);
  const foes = [...rivals, ...minorsOf(game).filter((m) => weaker(m) && !tribes.includes(m))];
  const grown = !early && army.length >= character.army - (islander(game, power) ? LIGHTER : 0);
  // Ъ76: раньше срока за море — к малой стране или к державе вдвое слабее.
  const easy = (p: string): boolean => army.length >= RAIDERS && (!rivals.includes(p) || strengthOf(game, power) >= TWICE * strengthOf(game, p));
  const overseas = (list: string[]): string[] => list.filter((p) => (grown || easy(p) || (conqueror(game, p) && army.length >= RAIDERS)) && paid(p));
  // Ъ64: малая страна полков не двигает, поэтому хватает расчёта боя; с державой — порог армии, а раньше срока — двойной перевес.
  // Ъ79: завоевателю в спину бьют, не дожидаясь ни своего срока, ни порога армии.
  const ready = (p: string): boolean => !rivals.includes(p) || ((conqueror(game, p) || pinned(p) || p === joint) && army.length >= RAIDERS) || (early && !character.rush ? strengthOf(game, power) >= TWICE * strengthOf(game, p) : army.length >= character.army);
  // Ъ93: малая страна в ответ не бьёт, поэтому война с ней не мешает напасть на державу.
  const engaged = enemies.some((e) => powersOf(game).includes(e));
  const near = engaged ? [] : foes.filter((p) => (!enemies.length || rivals.includes(p)) && ready(p) && struck(p));
  // За морем малая страна раньше державы: у неё нет союзников с флотом, а полки стоят в столице. Война с тем, кого не достать, второй войне не мешает, если победа за морем верная.
  const sure = overseas(foes).filter((p) => landing(game, power, [p], army, undefined, shut)!.sure);
  // Ъ101: вторую войну за морем со страной начинают, только когда по нынешним врагам нет ни похода, ни верной высадки (Ъ97); какая высадка годится — Ъ97–Ъ99.
  const stuck = enemies.every((e) => !campaign(game, power, [e], army, shut) && !landings(game, power, [e], army, undefined, shut).some((plan) => plan.sure));
  const prey = weakest(near) ?? (stuck ? weakest(sure.filter((p) => p === leader || !rivals.includes(p))) : undefined) ?? (enemies.length ? undefined : weakest(sure) ?? weakest(overseas(foes)));
  // Ъ80: до завоевателя не дойти, но флот его запрёт.
  const choked = prey || enemies.length ? undefined : weakest(powersOf(game).filter((p) => !spared.includes(p) && (!leader || p === leader) && (conqueror(game, p) || character.choke || p === risingOf(game)) && (rivals.includes(p) || !overland(game, power).has(homeOf(game, p))) && squeezes(game, power, p)));
  // Ъ92: союзника бьют, только когда больше некого, а его столицу берут уже сейчас.
  const friend = !character.betray || early || shut(homeOf(game, power)) || prey || choked || enemies.length ? undefined
    : alliesOf(dip(game), power).find((a) => army.length > armyOf(game, a).length && landTarget(game, power, [a], army)?.to === homeOf(game, a));
  const to = prey ?? choked ?? friend;
  return to ? [{ power, order: 'war', to }] : [];
}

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
  const { posts, land, strike, sorties, ships, calm, idle } = (fronted(game, power, rivals) ? front : quiet)(game, power, rivals, enemies, army, prey, character, chest);
  // Ъ128: без денег на удар десант не ударит — купцы не уходят в море, а возят товар: выручка и есть следующий поход.
  const broke = shelf(game, power).money < attackCost(tec(game), power, army.slice(0, WEAK));
  const guard = !islander(game, power) ? [] : homeGuard(game, power, strike);
  const sea = seaOrders(ships.reduce(withoutShip, game), power, rivals, enemies, strike.filter((r) => !guard.includes(r)), land.length > 0 || broke, prey, chest - attackCost(tec(game), power, army.filter((r) => land.some((o) => o.order === 'attack' && (o.regiments as string[]).includes(r.id)))));
  const busy = new Set([...land, ...sea].flatMap((o) => (o.regiments ?? []) as string[]));
  const willed = (rivals.length ? land.length : land.some((o) => o.order === 'attack' && powersOf(game).includes(pol(game).owners[o.to as ProvinceId] ?? ''))) || (rivals.length ? enemies : []).some((e) => landTarget(game, power, [e], army) || landing(game, power, [e], army)?.sure) ? [] : declare(game, power, army, character, enemies);
  // Ъ124: малую страну берут и на войне с державой: в ответ она не бьёт (Ъ93).
  const hunted = signs.length ? undefined : quarry(game, power, army, enemies, prey.shut);
  // Ъ133: в сговоре против растущего войну объявляют все разом, хотя бы денег хватало лишь на один удар и шла другая война.
  const league = leagueOf(game);
  const sworn = league?.members.includes(power) && !broke && !signs.includes('capital') && !enemies.includes(league.foe) ? league.foe : undefined;
  const wars = [...willed, ...[hunted, sworn].filter((to) => to !== undefined && !willed.some((o) => o.to === to)).map((to) => ({ power, order: 'war', to: to! }))];
  // Ъ101: в ход объявления войско уже идёт к цели; Ъ106: на войне у границы полки без дела идут к следующей цели.
  const aims = idle ? [...enemies, ...prey.tribes] : wars.map((o) => o.to as string).filter((to) => campaign(game, power, [to], army, prey.shut));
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
