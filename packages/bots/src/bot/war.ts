// Война и мир: когда объявлять, с кем мириться; сами удары — land.ts и sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type Bundle } from '@imp/rules/content';
import { attackCost, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import type { Character } from '../character.ts';
import { friendsOf } from './embassy.ts';
import { WEAK, armyOf, isFit } from './force.ts';
import { defence } from './defence.ts';
import { byWorth, garrison, homeGuard, take } from './garrison.ts';
import { landTarget } from './land.ts';
import { menace } from './leader.ts';
import { newest } from './roster.ts';
import { appeal } from './path.ts';
import { preyOf, withoutShip } from './overseas.ts';
import { affords, dip, homeOf, islander, minorsOf, neighboursOf, overland, pol, powersOf, regimentsOf, shelf, tec } from './parts.ts';
import { reinforce, strikes } from './strikes.ts';
import { landing, seaOrders } from './sea.ts';
import { conqueror, counter, squeezes, tied } from './rear.ts';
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

/** Брать у врага нечего даже всей армией, или армии почти нет — война ни к чему. */
const pointless = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[]): boolean =>
  !(conqueror(game, enemy) && squeezes(game, power, enemy)) && (army.length < WEAK || !(landTarget(game, power, [enemy], army) || landing(game, power, [enemy], army)));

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
  const spared = [power, ...alliesOf(dip(game), power), ...friendsOf(game, power)];
  const weaker = (p: string): boolean => !spared.includes(p) && strengthOf(game, power) + tied(game, power, p) > strengthOf(game, p);
  const leader = menace(game, power);
  const rivals = powersOf(game).filter((p) => weaker(p) && (!leader || p === leader));
  // Расчётливый берёт сперва того, кто уже воюет (Ъ19). При равной силе — по месту столицы, а не по номеру в списке.
  const busy = (p: string): number => Number(character.sly && powersOf(game).some((q) => q !== p && atWar(dip(game), q, p)));
  const weakest = (list: string[]): string | undefined => list.sort((a, b) => Number(b === leader) - Number(a === leader) || busy(b) - busy(a) || appeal(game, power, b) - appeal(game, power, a) || strengthOf(game, a) - strengthOf(game, b) || homeOf(game, a) - homeOf(game, b))[0];
  // Й16: племени войну не объявляют.
  const tribes = tribesOnMap(game.state.settings);
  const foes = [...rivals, ...minorsOf(game).filter((m) => weaker(m) && !tribes.includes(m))];
  const grown = !early && army.length >= character.army - (islander(game, power) ? LIGHTER : 0);
  // Ъ76: раньше срока за море — к малой стране или к державе вдвое слабее.
  const easy = (p: string): boolean => army.length >= RAIDERS && (!rivals.includes(p) || strengthOf(game, power) >= TWICE * strengthOf(game, p));
  const overseas = (list: string[]): string[] => list.filter((p) => (grown || easy(p) || (conqueror(game, p) && army.length >= RAIDERS)) && landing(game, power, [p], army));
  // Ъ64: малая страна полков не двигает, поэтому хватает расчёта боя; с державой — порог армии, а раньше срока — двойной перевес.
  // Ъ79: завоевателю в спину бьют, не дожидаясь ни своего срока, ни порога армии.
  const ready = (p: string): boolean => !rivals.includes(p) || (conqueror(game, p) && army.length >= RAIDERS) || (early ? strengthOf(game, power) >= TWICE * strengthOf(game, p) : army.length >= character.army);
  const near = enemies.length ? [] : foes.filter((p) => ready(p) && landTarget(game, power, [p], army));
  // За морем малая страна раньше державы: у неё нет союзников с флотом, а полки стоят в столице. Война с тем, кого не достать, второй войне не мешает, если победа за морем верная.
  const sure = overseas(foes).filter((p) => landing(game, power, [p], army)!.sure);
  const prey = weakest(near) ?? weakest(sure.filter((p) => p === leader || !rivals.includes(p))) ?? (enemies.length ? undefined : weakest(sure) ?? weakest(overseas(foes)));
  // Ъ80: до завоевателя не дойти, но флот его запрёт.
  const choked = prey || enemies.length ? undefined : weakest(powersOf(game).filter((p) => !spared.includes(p) && (!leader || p === leader) && conqueror(game, p) && (rivals.includes(p) || !overland(game, power).has(homeOf(game, p))) && squeezes(game, power, p)));
  return prey ?? choked ? [{ power, order: 'war', to: (prey ?? choked)! }] : [];
}

/** Ъ77: деньги на атаки этого хода (Ч29) — на всю годную армию, если ей есть на кого идти: враг, ничья область по соседству или племя, которое берут без войны. Их откладывают раньше прочих трат; в долг не атакуют. */
export function warChest(game: Game, power: PowerId, character: Character): number {
  const army = armyOf(game, power);
  const { owners } = pol(game);
  const goes = dip(game).wars.some((war) => war.includes(power)) || preyOf(game, power, character).tribes.length > 0
    || army.some((r) => neighboursOf(game.board, r.province).some((to) => owners[to] === undefined));
  return goes ? Math.min(Math.max(0, shelf(game, power).money), attackCost(tec(game), power, army)) : 0;
}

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

  // Сперва оборона от нынешних врагов: гарнизоны и вылазка флота к высадке у своего берега.
  // Ъ78: ещё раньше — встречный удар всеми, кроме гарнизона столицы.
  const inner = [...garrison(game, power, strangers(game, power), army, [homeOf(game, power)]).values()].flat();
  const back = rivals.length ? counter(game, power, rivals, army.filter((r) => !inner.includes(r)), chest) : [];
  const gone = new Set(back.flatMap((o) => o.regiments as string[]));
  const purse = chest - attackCost(tec(game), power, army.filter((r) => gone.has(r.id)));
  const { posts, orders: sorties, ships, calm } = defence(game, power, rivals, army.filter((r) => !gone.has(r.id)));
  const strike = army.filter((r) => !gone.has(r.id) && ![...posts.values()].some((post) => post.includes(r)));
  const prey = preyOf(game, power, character);
  // Ъ12: столицу от всех, кто достаёт, держат раньше, чем бьют.
  const kept = [...garrison(game, power, strangers(game, power), strike, [homeOf(game, power)]).values()].flat();
  const field = strike.filter((r) => !kept.includes(r));
  const hit = new Set(back.map((o) => o.to));
  const fresh = strikes(game, power, [...enemies, ...prey.tribes], field, (to) => prey.shut(to) || hit.has(to), purse);
  const land = reinforce(game, power, [...back, ...fresh], [...army.filter((r) => gone.has(r.id)), ...field], chest);
  const guard = !islander(game, power) ? [] : homeGuard(game, power, strike);
  const sea = seaOrders(ships.reduce(withoutShip, game), power, rivals, enemies, strike.filter((r) => !guard.includes(r)), land.length > 0, prey, purse);
  // Кому дела не нашлось — в гарнизоны от всех, кто достаёт, а не только от врагов (Ъ12).
  const busy = new Set([...land, ...sea].flatMap((o) => (o.regiments ?? []) as string[]));
  const rest = garrison(calm, power, strangers(game, power), strike.filter((r) => !busy.has(r.id)), byWorth(game, power).filter((p) => !posts.has(p)));
  return [
    ...(better ? [{ power, order: 'upgrade', regiments: [better.id] }] : []),
    ...take(power, posts),
    ...take(power, rest),
    ...land,
    ...sorties,
    ...sea,
    // Ъ54: из ямы — мир с каждым, кто не слабее.
    ...enemies.filter((e) => truce(e) || ((signs.includes('capital') || signs.includes('land')) && strengthOf(game, e) >= strengthOf(game, power)) || (pointless(game, power, e, army) && !waits(game, power, e))).map((to) => ({ power, order: 'peace', to })),
    ...(land.length || enemies.some((e) => landTarget(game, power, [e], army) || landing(game, power, [e], army)?.sure) ? [] : declare(game, power, army, character, enemies)),
  ];
}
