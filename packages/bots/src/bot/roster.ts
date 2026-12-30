// Ъ78: кого нанять — расчётом. Каждый открытый вид пробуют в бою рядом с нынешней армией: против ближних целей и в обороне своих областей под угрозой.
import type { Game, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { GARRISON, LINE, REGIMENTS, REGIMENT_KINDS, START_PRICE, type Arm, type Good, type GunKind, type RegimentKind, type TradeGood } from '@imp/rules/content';
import { battle, fieldOf, type Field, type Regiment } from '@imp/rules/modules/army';
import { alliesOf, atWar } from '@imp/rules/modules/diplomacy';
import { rulerOf } from '@imp/rules/modules/politics';
import { gunsOf, regimentOpen } from '@imp/rules/modules/technology';
import { friendsOf } from './embassy.ts';
import { armyOf, fight, fortIn, postedIn, takes, wins } from './force.ts';
import { byWorth } from './garrison.ts';
import { dip, homeOf, minorsOf, neighboursOf, pol, powersOf, provincesOf, tec } from './parts.ts';
import { progressOf, worthOf } from './tactics.ts';
import { reach, rivalsNear, shoreOf, strangers, strengthOf } from './threat.ts';

/** Сколько целей и областей под угрозой берут в расчёт и сколько своих полков ставят в пробный бой: перебор дешёвый. */
const AIMS = 4;
const PERILS = 2;
const MOST = 12;
const SQUAD = 3;
/** Крестьянин и его еда рядом с материалами полка, в деньгах. */
const HEAD = 1500;
const priceOf = (kind: RegimentKind): number => HEAD + Object.entries(REGIMENTS[kind].cost).reduce((sum, [good, n]) => sum + START_PRICE[good as TradeGood] * n, 0);

/** Новейший открытый вид рода: старше него уже не наймёшь (У24). */
export const newest = (game: Game, power: PowerId, arm: Arm): RegimentKind | undefined => REGIMENT_KINDS.filter((kind) => REGIMENTS[kind].arm === arm && regimentOpen(tec(game), power, kind)).at(-1);

interface Aim {
  readonly defenders: readonly Regiment[];
  readonly fort: number;
  readonly guns: GunKind;
  /** Откуда бьют: своя соседняя область; null — с моря. */
  readonly from: ProvinceId | null;
  readonly to: ProvinceId | null;
}

/** Ближние цели: чужие области у своей границы, на войне — вражеские; по суше никого — столицы за морем; нет и их — столица малой страны, как в начале партии. */
function aims(game: Game, power: PowerId, army: readonly Regiment[]): Aim[] {
  const { owners } = pol(game);
  const spared = [power, ...alliesOf(dip(game), power), ...friendsOf(game, power)];
  const own = provincesOf(game, power);
  const aim = (to: ProvinceId): Aim => ({ defenders: postedIn(game, to), fort: fortIn(game, to), guns: gunsOf(tec(game), rulerOf(pol(game), to)), from: own.find((p) => neighboursOf(game.board, p).includes(to)) ?? null, to });
  const hard = (a: Aim): number => a.defenders.length + 2 * a.fort;
  const open = (to: ProvinceId): boolean => !spared.includes(owners[to] ?? '');
  const near = [...new Set(own.flatMap((p) => neighboursOf(game.board, p)))].filter(open);
  const hostile = near.filter((to) => owners[to] !== undefined && atWar(dip(game), power, owners[to]!));
  const afar = [...powersOf(game), ...minorsOf(game)].filter((p) => !spared.includes(p)).map((p) => homeOf(game, p)).filter((to) => shoreOf(game, to) !== null);
  const found = [hostile, near, afar].map((list) => list.map(aim).filter(hard)).find((list) => list.length);
  const plain: Aim = { defenders: GARRISON.map((kind, i) => ({ id: `aim-${i}`, owner: '', kind, province: -1, losses: 0, points: 0 })), fort: 1, guns: 'royal', from: -1, to: null };
  if (!found) return [plain];
  // Что армия уже берёт, то нового полка не просит: считают по целям, которые ей пока не по силам; все по силам — по самым трудным.
  const beyond = found.filter((a) => a.to !== null && !takes(game, army, a.defenders, a.to));
  return (beyond.length ? beyond.sort((a, b) => hard(a) - hard(b)) : found.sort((a, b) => hard(b) - hard(a))).slice(0, AIMS);
}

/** Свои области, которые возьмёт тот, кто до них достаёт: на войне — враг, в мирное время — кто сильнее. */
function perils(game: Game, power: PowerId): { to: ProvinceId; threat: Regiment[] }[] {
  const enemies = strangers(game, power).filter((p) => atWar(dip(game), power, p));
  const foes = enemies.length ? enemies : strangers(game, power).filter((p) => strengthOf(game, p) > strengthOf(game, power));
  const found: { to: ProvinceId; threat: Regiment[] }[] = [];
  for (const to of byWorth(game, power)) {
    const threat = foes.map((f) => reach(game, f, to)).find((t) => t.length && wins(game, t, postedIn(game, to), to));
    if (threat) found.push({ to, threat });
    if (found.length === PERILS) break;
  }
  return found;
}

/** Армия главного соперника: на войне — врага, в мирное время — соседа или того, кто доплывёт; у кого полков больше. */
function main(game: Game, power: PowerId): Regiment[] {
  const enemies = strangers(game, power).filter((p) => atWar(dip(game), power, p));
  const armies = (enemies.length ? enemies : rivalsNear(game, power)).map((p) => armyOf(game, p));
  return armies.sort((a, b) => b.length - a.length)[0]?.sort((a, b) => a.losses - b.losses).slice(0, MOST) ?? [];
}

/** Открытые виды от нужного к ненужному: что новый полк прибавляет армии в бою на единицу цены. */
export function wanted(game: Game, power: PowerId): RegimentKind[] {
  const kinds = LINE.flatMap((arm) => newest(game, power, arm) ?? []);
  if (kinds.length < 2) return kinds;
  const army = armyOf(game, power).sort((a, b) => a.losses - b.losses).slice(0, MOST);
  const home = homeOf(game, power);
  const recruit = (kind: RegimentKind, province: ProvinceId): Regiment => ({ id: 'recruit', owner: power, kind, province, losses: 0, points: 0 });
  const attacks = aims(game, power, army).map(({ defenders, fort, guns, from, to }) => {
    const at = from ?? home;
    const sent = from === null ? army : army.map((r) => ({ ...r, province: at }));
    const field: Field = to === null ? {} : fieldOf(game.board, to, [recruit(kinds[0]!, at)]);
    const worth = (list: readonly Regiment[]): number => progressOf(battle(list, defenders, fort, guns, undefined, field), list.length);
    const base = sent.length ? worth(sent) : 0;
    // Один новый полк и трое таких же: у малой армии один полк ничего не решает.
    return (kind: RegimentKind): number => worth([...sent, recruit(kind, at)]) - base + (worth([...sent, ...Array.from({ length: SQUAD }, () => recruit(kind, at))]) - base) / SQUAD;
  });
  const defences = perils(game, power).map(({ to, threat }) => {
    const posted = postedIn(game, to).filter((r) => r.owner === power);
    const worth = (list: readonly Regiment[]): number => -worthOf(fight(game, threat, list, to), threat.length);
    const base = worth(posted);
    return (kind: RegimentKind): number => worth([...posted, recruit(kind, to)]) - base;
  });
  // Главный соперник в поле: его армия на нашу и наша на его — так состав отвечает чужому составу (пики на конницу, огонь на пики, конница на орудия).
  const rival = main(game, power);
  if (rival.length) {
    const ours = (list: readonly Regiment[]): number => progressOf(battle(list, rival, 0), list.length);
    const theirs = (list: readonly Regiment[]): number => -worthOf(battle(rival, list, 0), rival.length);
    const [a, d] = [army.length ? ours(army) : 0, theirs(army)];
    attacks.push((kind) => ours([...army, recruit(kind, home)]) - a);
    defences.push((kind) => theirs([...army, recruit(kind, home)]) - d);
  }
  const score = new Map(kinds.map((kind) => [kind, [...attacks, ...defences].reduce((sum, gain) => sum + gain(kind), 0) / priceOf(kind)]));
  return kinds.sort((a, b) => score.get(b)! - score.get(a)!);
}
