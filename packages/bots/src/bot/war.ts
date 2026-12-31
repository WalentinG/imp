// Война и мир: когда объявлять, с кем мириться; сами удары — land.ts и sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type Bundle } from '@imp/rules/content';
import type { ProvinceId } from '@imp/rules/board';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import type { Ship } from '@imp/rules/modules/navy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import type { Character } from '../character.ts';
import { friendsOf } from './embassy.ts';
import { WEAK, armyOf, isFit } from './force.ts';
import { council, fronted, rally } from './council.ts';
import { defence } from './defence.ts';
import { byWorth, garrison, homeGuard, take, type Posts } from './garrison.ts';
import { landTarget } from './land.ts';
import { menace, risingOf } from './leader.ts';
import { newest } from './roster.ts';
import { appeal } from './path.ts';
import { preyOf, withoutShip, type Prey } from './overseas.ts';
import { affords, dip, homeOf, islander, minorsOf, neighboursOf, overland, pol, powersOf, regimentsOf, shelf, tec } from './parts.ts';
import { reinforce, strikes } from './strikes.ts';
import { landing, seaOrders } from './sea.ts';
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

/** Ъ86: до этого хода столиц держав не берут: проигравший в начале ещё может подняться. */
const GRACE = 25;
const spares = (game: Game) => (to: ProvinceId): boolean => game.state.turn < GRACE && powersOf(game).some((p) => homeOf(game, p) === to);

/** Брать у врага нечего даже всей армией, или армии почти нет — война ни к чему. */
const pointless = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[], choke = false): boolean =>
  !((conqueror(game, enemy) || (choke && powersOf(game).includes(enemy))) && squeezes(game, power, enemy)) && (army.length < WEAK || !(landTarget(game, power, [enemy], army) || landing(game, power, [enemy], army)));

/** Ы22: мириться вместе. С врагом бот мирится, только когда того же хотят все, кто с той и с другой стороны воюет как союзник. */
function waits(game: Game, power: PowerId, enemy: string): boolean {
  const state = dip(game);
  const tired = (p: PowerId, foe: string): boolean => pointless(game, p, foe, armyOf(game, p));
  // Вызов ещё без ответа: союзник вступит в войну в этот же ход.
  return (
    state.calls.some(({ victim, attacker }) => (victim === power && attacker === enemy) || (victim === enemy && attacker === power)) ||
    alliesOf(state, power).some((f) => atWar(state, f, enemy) && !tired(f, enemy)) ||
    alliesOf(state, enemy).some((other) => atWar(state, power, other) && !tired(power, other))
  );
}

/** Одна война за раз, и только с тем, кто слабее: союзники в счёт с обеих сторон (Ъ9, Ъ10), — и у кого есть что взять: сосед, а нет его — страна или держава за морем. Вторую войну начинают, только если `enemies` не достать, а победа за морем верная. Союзников и друзей бот не трогает. Есть лидер — из держав бьют только его и раньше малых стран (Ъ23), но и против него нужен перевес (Ъ24). */
function declare(game: Game, power: PowerId, army: readonly Regiment[], character: Character, enemies: readonly string[]): Order[] {
  if (game.state.turn < EARLY * character.since) return [];
  const early = game.state.turn < character.since;
  const spared = [power, ...enemies, ...alliesOf(dip(game), power), ...friendsOf(game, power)];
  const weaker = (p: string): boolean => !spared.includes(p) && strengthOf(game, power) + tied(game, power, p) > strengthOf(game, p);
  const leader = menace(game, power);
  // Ъ86: натиск меряет не всю силу державы, а бой за область: хватает и равных полков.
  const bold = (p: string): boolean => !!character.rush && !spared.includes(p) && army.length >= RAIDERS && army.length >= armyOf(game, p).length;
  const rivals = powersOf(game).filter((p) => (weaker(p) || bold(p)) && (!leader || p === leader));
  // Расчётливый берёт сперва того, кто уже воюет (Ъ19). При равной силе — по месту столицы, а не по номеру в списке.
  // Ъ89: растущего бьют раньше прочих; Ъ90: того, с кем уже воюет союзник, — следом; хищник — сперва малых (Ъ86).
  const rising = character.press ? risingOf(game) : null;
  const pinned = (p: string): boolean => !!character.pincer && rivals.includes(p) && alliesOf(dip(game), power).some((a) => atWar(dip(game), a, p));
  const first = (p: string): number => (p === rising ? 4 : 0) + (pinned(p) ? 2 : 0) + (character.minorsFirst && !rivals.includes(p) ? 1 : 0);
  const shut = spares(game);
  const busy = (p: string): number => Number(character.sly && powersOf(game).some((q) => q !== p && atWar(dip(game), q, p)));
  const weakest = (list: string[]): string | undefined => list.sort((a, b) => Number(b === leader) - Number(a === leader) || first(b) - first(a) || busy(b) - busy(a) || appeal(game, power, b) - appeal(game, power, a) || strengthOf(game, a) - strengthOf(game, b) || homeOf(game, a) - homeOf(game, b))[0];
  // Й16: племени войну не объявляют.
  const tribes = tribesOnMap(game.state.settings);
  const foes = [...rivals, ...minorsOf(game).filter((m) => weaker(m) && !tribes.includes(m))];
  const grown = !early && army.length >= character.army - (islander(game, power) ? LIGHTER : 0);
  // Ъ76: раньше срока за море — к малой стране или к державе вдвое слабее.
  const easy = (p: string): boolean => army.length >= RAIDERS && (!rivals.includes(p) || strengthOf(game, power) >= TWICE * strengthOf(game, p));
  const overseas = (list: string[]): string[] => list.filter((p) => (grown || easy(p) || (conqueror(game, p) && army.length >= RAIDERS)) && landing(game, power, [p], army, undefined, shut));
  // Ъ64: малая страна полков не двигает, поэтому хватает расчёта боя; с державой — порог армии, а раньше срока — двойной перевес.
  // Ъ79: завоевателю в спину бьют, не дожидаясь ни своего срока, ни порога армии.
  const ready = (p: string): boolean => !rivals.includes(p) || ((conqueror(game, p) || pinned(p)) && army.length >= RAIDERS) || (early && !character.rush ? strengthOf(game, power) >= TWICE * strengthOf(game, p) : army.length >= character.army);
  // Ъ93: малая страна в ответ не бьёт, поэтому война с ней не мешает напасть на державу.
  const engaged = enemies.some((e) => powersOf(game).includes(e));
  const near = engaged ? [] : foes.filter((p) => (!enemies.length || rivals.includes(p)) && ready(p) && landTarget(game, power, [p], army, shut));
  // За морем малая страна раньше державы: у неё нет союзников с флотом, а полки стоят в столице. Война с тем, кого не достать, второй войне не мешает, если победа за морем верная.
  const sure = overseas(foes).filter((p) => landing(game, power, [p], army, undefined, shut)!.sure);
  const prey = weakest(near) ?? weakest(sure.filter((p) => p === leader || !rivals.includes(p))) ?? (enemies.length ? undefined : weakest(sure) ?? weakest(overseas(foes)));
  // Ъ80: до завоевателя не дойти, но флот его запрёт.
  const choked = prey || enemies.length ? undefined : weakest(powersOf(game).filter((p) => !spared.includes(p) && (!leader || p === leader) && (conqueror(game, p) || character.choke) && (rivals.includes(p) || !overland(game, power).has(homeOf(game, p))) && squeezes(game, power, p)));
  // Ъ92: союзника бьют, только когда больше некого, а его столицу берут уже сейчас.
  const friend = !character.betray || early || shut(homeOf(game, power)) || prey || choked || enemies.length ? undefined
    : alliesOf(dip(game), power).find((a) => army.length > armyOf(game, a).length && landTarget(game, power, [a], army)?.to === homeOf(game, a));
  const to = prey ?? choked ?? friend;
  return to ? [{ power, order: 'war', to }] : [];
}

/** Ъ77: деньги на атаки этого хода (Ч29) — на всю годную армию, если ей есть на кого идти: враг, ничья область по соседству или племя, которое берут без войны. Их откладывают раньше прочих трат; в долг не атакуют. */
export function warChest(game: Game, power: PowerId, character: Character): number {
  const army = armyOf(game, power);
  const { owners } = pol(game);
  const goes = dip(game).wars.some((war) => war.includes(power)) || preyOf(game, power, character).tribes.length > 0
    || army.some((r) => neighboursOf(game.board, r.province).some((to) => owners[to] === undefined));
  return goes ? Math.min(Math.max(0, shelf(game, power).money), attackCost(tec(game), power, army)) : 0;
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
  // Ъ23: против лидера остальные державы мирятся между собой.
  const truce = (e: string): boolean => leader !== null && e !== leader && rivals.includes(e);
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
  const guard = !islander(game, power) ? [] : homeGuard(game, power, strike);
  const sea = seaOrders(ships.reduce(withoutShip, game), power, rivals, enemies, strike.filter((r) => !guard.includes(r)), land.length > 0, prey, chest - attackCost(tec(game), power, army.filter((r) => land.some((o) => o.order === 'attack' && (o.regiments as string[]).includes(r.id)))));
  // Кому дела не нашлось — в гарнизоны от всех, кто достаёт, а не только от врагов (Ъ12); на войне у границы от прочих держат одну столицу (Ъ96).
  const busy = new Set([...land, ...sea].flatMap((o) => (o.regiments ?? []) as string[]));
  const rest = garrison(calm, power, strangers(game, power), strike.filter((r) => !busy.has(r.id)), (idle ? [homeOf(game, power)] : byWorth(game, power)).filter((p) => !posts.has(p)));
  const kept = new Set([...rest.values()].flat().map((r) => r.id));
  return [
    ...(better ? [{ power, order: 'upgrade', regiments: [better.id] }] : []),
    ...take(power, posts),
    ...take(power, rest),
    ...(idle ? rally(game, power, rivals, strike.filter((r) => !busy.has(r.id) && !kept.has(r.id)), prey.shut) : []),
    ...land,
    ...sorties,
    ...sea,
    // Ъ54: из ямы — мир с каждым, кто не слабее.
    ...enemies.filter((e) => truce(e) || ((signs.includes('capital') || signs.includes('land')) && strengthOf(game, e) >= strengthOf(game, power)) || (pointless(game, power, e, army, character.choke) && !waits(game, power, e))).map((to) => ({ power, order: 'peace', to })),
    ...((rivals.length ? land.length : land.some((o) => o.order === 'attack' && powersOf(game).includes(pol(game).owners[o.to as ProvinceId] ?? ''))) || (rivals.length ? enemies : []).some((e) => landTarget(game, power, [e], army) || landing(game, power, [e], army)?.sure) ? [] : declare(game, power, army, character, enemies)),
  ];
}
