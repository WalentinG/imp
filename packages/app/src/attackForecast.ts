// Расчёт боя до хода: удары гуляют (Ч17), поэтому тот же бой по тому, что видно сейчас, сыгран много раз — отсюда шанс; на листе — обычный из этих боёв, с тем исходом, что выпадает чаще.
// Армия — все полки игрока, посланные в эту область (Ч3); защита — видимые чужие полки там и форт с его пушками. DOM нет.
import type { PowerId } from '@imp/rules';
import { CAVALRY, REGIMENTS, ROLES } from '@imp/rules/content';
import { ARMY, fieldOf, hopelessAttack, limitsOf, medalsOf, type ArmyState, type BattleResult, type Regiment } from '@imp/rules/modules/army';
import { CIVILIANS, fortOf, type CiviliansState } from '@imp/rules/modules/civilians';
import { POLITICS, hostOf, rulerOf, type PoliticsState } from '@imp/rules/modules/politics';
import { TECHNOLOGY, gunsOf, type TechnologyState } from '@imp/rules/modules/technology';
import { fieldLines, sideName, sideOf, spareLine, troopOf, verdictFor, type BattleView, type Side } from './battleView.ts';
import { seenOf, type Draft } from './draft.ts';
import { oddsOf } from './odds.ts';
import type { Party } from './party.ts';
import { provinceCell, provinceName } from './places.ts';
import { hiddenCells, knowledge } from './unknown.ts';

export interface Forecast {
  readonly view: BattleView;
  /** Чаще победа, чем поражение. */
  readonly won: boolean;
  /** Сколько боёв из ста выиграны, 0–100; города не видно, а с ним и гарнизона, — null. */
  readonly chance: number | null;
  /** То же словом: «Возьмёте», «Шансы равны». */
  readonly say: string;
  readonly mood: 'good' | 'even' | 'bad';
  /** Ч22: враг слишком силён — полки отойдут без боя. */
  readonly leaves: boolean;
  /** Почему не взять, одной фразой; нечего сказать — null. */
  readonly why: string | null;
}

/** Шанс словом: от такого числа и выше. */
const WORDS = [[95, 'Возьмёте', 'good'], [65, 'Скорее возьмёте', 'good'], [35, 'Шансы равны', 'even'], [5, 'Скорее не возьмёте', 'bad'], [0, 'Не возьмёте', 'bad']] as const;

/** Какие полки игрока черновик шлёт атаковать область `to`. */
export const attackersOf = (draft: Draft, me: PowerId, to: number): string[] =>
  draft.filter((o) => o.power === me && o.order === 'attack' && Number(o.to) === to).flatMap((o) => o.regiments as string[]);

/** Итог атаки на область по тому, что игрок видит сейчас; полков в ней нет — null. */
export function attackForecast(party: Party, to: number, names: readonly string[] = attackersOf(party.draft, party.me, to)): Forecast | null {
  const seen = seenOf(party);
  const { me } = party;
  const all = (seen.state.modules[ARMY] as ArmyState | undefined)?.regiments ?? [];
  const ours = all.filter((r) => names.includes(r.id));
  if (!ours.length) return null;
  const politics = seen.state.modules[POLITICS] as PoliticsState;
  const owner = rulerOf(politics, to);
  const theirs = all.filter((r) => r.province === to && r.owner !== me);
  const town = seen.board.provinces.get(to)?.town ?? null;
  const fort = town === null ? 0 : fortOf(seen.state.modules[CIVILIANS] as CiviliansState, town);
  const science = seen.state.modules[TECHNOLOGY] as TechnologyState;
  const host = owner === null ? null : hostOf(politics, owner);
  const guns = gunsOf(science, host);
  const field = { ...fieldOf(seen.board, to, ours), limits: limitsOf(science, me, host) }; // Ч44, Ч45, Ч47
  const { chance, played } = oddsOf(ours, theirs, fort, guns, undefined, field);
  const blind = town !== null && hiddenCells(seen, me).has(town);
  const leaves = !blind && hopelessAttack(ours, theirs, fort, guns, field);
  const [, say, mood] = blind ? ([0, 'Гарнизон не виден', 'even'] as const) : leaves ? ([0, 'Враг сильнее: отойдут без боя', 'bad'] as const) : WORDS.find(([from]) => chance >= from)!;
  // Лист не спорит с шансом: из боёв с частым исходом — средний по потерям игрока.
  const toll = (b: BattleResult): number => b.losses.reduce((sum, l) => sum + (names.includes(l.regiment) ? l.to - l.from : 0), 0);
  const usual = played.filter((b) => b.won === chance >= 50).sort((a, b) => toll(a) - toll(b));
  const likely = usual[Math.floor(usual.length / 2)]!;
  const { fell: _, ...calm } = likely;
  const result: BattleResult = leaves ? { ...calm, won: false, rounds: 0, silenced: false, reserve: [], losses: likely.losses.map((l) => ({ ...l, to: l.from })) } : likely;
  const after = new Map(result.losses.map((l) => [l.regiment, l]));
  const known = knowledge(party);
  // Как в отчёте о бое: сила до и после, свойства вида; судьба — если бой пойдёт так (Ч19, Ч20).
  const side = (who: string | null, won: boolean, attacking: boolean, list: readonly Regiment[]): Side => sideOf(who, sideName(who, list.map((r) => r.owner), known.name), won, list.map((r) => {
    const loss = after.get(r.id);
    const [from, to] = [loss?.from ?? r.losses, loss?.to ?? r.losses];
    const medals = medalsOf(r.points);
    const gone = to >= 100;
    return troopOf(r.id, r.kind, from, to, gone, medals, 0, gone ? 'dead' : result.reserve.includes(r.id) ? 'spare' : attacking ? (result.won ? 'entered' : 'fled') : result.won ? 'fled' : 'held');
  }));
  const [attacker, defender] = [side(me, result.won, true, ours), side(owner, !result.won, false, theirs)];
  const cell = provinceCell(seen, me, to);
  const view: BattleView = {
    place: provinceName(seen, me, to),
    ...(cell ? { cell } : {}),
    rounds: result.rounds,
    fort: { from: fort, to: result.silenced ? fort - 1 : fort },
    ...(result.fell && { fell: result.fell }),
    attacker,
    defender,
    ...verdictFor(me, attacker, defender, result.won),
    verdict: blind || leaves ? say : `${say} · ${chance}%`,
    bad: mood === 'bad',
    after: [...fieldLines(field.ground, field.landing, fort), spareLine(attacker.name, attacker.troops), spareLine(defender.name, defender.troops)].filter(Boolean),
  };
  return { view, won: result.won, chance: blind ? null : chance, say, mood, leaves, why: blind ? 'если враг намного сильнее — отойдут без боя' : mood !== 'bad' ? null : whyNot(ours, theirs, fort) };
}

/** Почему не взять. Форт (Ч9, Ч47, Ч48): на стену не лезут — её открывают пушки, ружьём пушку форта сбивают только большим числом, орудий нужно по одному на пушку форта. Поле (Ч33, Ч35): конница вязнет в пиках, медленных без ружей расстреливают на подходе. */
function whyNot(ours: readonly Regiment[], theirs: readonly Regiment[], fort: number): string | null {
  const [mine, foes] = [ours.map((r) => REGIMENTS[r.kind]), theirs.map((r) => REGIMENTS[r.kind])];
  if (!fort) {
    if (mine.every((r) => CAVALRY.includes(r.arm)) && foes.some((r) => r.arm === 'lineInfantry')) return 'конница вязнет в пиках: нужны стрелки или пушки';
    return foes.some((r) => r.fire > 0) && mine.every((r) => r.fire === 0 && r.speed < ROLES.fast) ? 'на подходе вас расстреляют: нужны конница или свои стрелки' : null;
  }
  const cannons = mine.filter((r) => r.arm.endsWith('Artillery')).length;
  if (!cannons) return mine.some((r) => r.fire > 0) ? 'без пушек стену не взять: ружьём пушку форта сбивают только большим числом' : 'без пушек стену не взять: на неё не лезут';
  if (cannons === mine.length) return 'пушкам нужен заслон: пушки форта разобьют их на подходе';
  return cannons < fort ? `пушек мало: у форта их ${fort}, на каждую нужна своя` : null;
}
