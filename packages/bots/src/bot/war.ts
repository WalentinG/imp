// Война и мир: когда объявлять, с кем мириться; сами удары — land.ts и sea.ts.
import type { Game, Order, PowerId } from '@imp/rules';
import { REGIMENTS, type Bundle } from '@imp/rules/content';
import type { Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { tribesOnMap } from '@imp/rules/modules/politics';
import type { Character } from '../character.ts';
import { friendsOf } from './embassy.ts';
import { WEAK, armyOf, isFit } from './force.ts';
import { byWorth, garrison, take } from './garrison.ts';
import { landOrders, landTarget } from './land.ts';
import { menace } from './leader.ts';
import { newest } from './muster.ts';
import { preyOf } from './overseas.ts';
import { affords, dip, homeOf, minorsOf, powersOf, regimentsOf } from './parts.ts';
import { landing, seaOrders } from './sea.ts';
import { strangers, strengthOf } from './threat.ts';

/** За море хватает армии меньше, чем на соседа, на столько полков: области там часто пустые, под одним фортом. */
const LIGHTER = 2;

/** Брать у врага нечего даже всей армией, или армии почти нет — война ни к чему. */
const pointless = (game: Game, power: PowerId, enemy: string, army: readonly Regiment[]): boolean =>
  army.length < WEAK || !(landTarget(game, power, [enemy], army) || (powersOf(game).includes(enemy) && landing(game, power, [enemy], army)));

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

/** Одна война за раз, и только с тем, кто слабее: союзники в счёт с обеих сторон (Ъ9, Ъ10), — и у кого есть что взять: сосед, а нет его — держава за морем. Союзников и друзей бот не трогает. Есть лидер — из держав бьют только его и раньше малых стран (Ъ23), но и против него нужен перевес (Ъ24). */
function declare(game: Game, power: PowerId, army: readonly Regiment[], character: Character): Order[] {
  if (game.state.turn < character.since) return [];
  const spared = [power, ...alliesOf(dip(game), power), ...friendsOf(game, power)];
  const weaker = (p: string): boolean => !spared.includes(p) && strengthOf(game, power) > strengthOf(game, p);
  const leader = menace(game, power);
  const rivals = powersOf(game).filter((p) => weaker(p) && (!leader || p === leader));
  // Расчётливый берёт сперва того, кто уже воюет (Ъ19). При равной силе — по месту столицы, а не по номеру в списке.
  const busy = (p: string): number => Number(character.sly && powersOf(game).some((q) => q !== p && atWar(dip(game), q, p)));
  const weakest = (list: string[]): string | undefined => list.sort((a, b) => Number(b === leader) - Number(a === leader) || busy(b) - busy(a) || strengthOf(game, a) - strengthOf(game, b) || homeOf(game, a) - homeOf(game, b))[0];
  // Й16: племени войну не объявляют.
  const tribes = tribesOnMap(game.state.settings);
  const near = army.length < character.army ? [] : [...rivals, ...minorsOf(game).filter((m) => weaker(m) && !tribes.includes(m))].filter((p) => landTarget(game, power, [p], army));
  const prey = weakest(near) ?? (army.length < character.army - LIGHTER ? undefined : weakest(rivals.filter((p) => landing(game, power, [p], army))));
  return prey ? [{ power, order: 'war', to: prey }] : [];
}

/** Улучшение полка, переходы, атаки, флот, мир и война. */
export function warfare(game: Game, power: PowerId, left: Game | null, character: Character): Order[] {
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

  // Сперва гарнизоны от нынешних врагов. Кто сильнее каждого из них, держит одну столицу: остальные полки нужнее в ударе.
  const strong = rivals.every((r) => strengthOf(game, power) > strengthOf(game, r));
  const posts = garrison(game, power, rivals, army, strong ? [homeOf(game, power)] : byWorth(game, power));
  const strike = army.filter((r) => ![...posts.values()].some((post) => post.includes(r)));
  const prey = preyOf(game, power, character);
  const land = landOrders(game, power, [...enemies, ...prey.tribes], strike, prey.shut);
  const sea = seaOrders(game, power, rivals, strike, land.length > 0, prey);
  // Кому дела не нашлось — в гарнизоны от всех, кто достаёт, а не только от врагов (Ъ12).
  const busy = new Set([...land, ...sea].flatMap((o) => (o.regiments ?? []) as string[]));
  const rest = garrison(game, power, strangers(game, power), strike.filter((r) => !busy.has(r.id)), byWorth(game, power).filter((p) => !posts.has(p)));
  return [
    ...(better ? [{ power, order: 'upgrade', regiments: [better.id] }] : []),
    ...take(power, posts),
    ...take(power, rest),
    ...land,
    ...sea,
    ...enemies.filter((e) => truce(e) || (pointless(game, power, e, army) && !waits(game, power, e))).map((to) => ({ power, order: 'peace', to })),
    ...(enemies.length || land.length ? [] : declare(game, power, army, character)),
  ];
}
