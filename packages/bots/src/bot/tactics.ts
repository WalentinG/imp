// Расчёт составов (Ъ78–Ъ81): чего стоит бой каждой стороне и в каком порядке ставить полки в армию.
import { REGIMENTS, type Arm, type Ground } from '@imp/rules/content';
import type { BattleResult, Regiment } from '@imp/rules/modules/army';

/** Во сколько потерь бот ценит победу и сбитый уровень форта: разбитый полк — это 50. */
const WIN = 300;
const FELL = 100;

const toll = (result: BattleResult, from: number, to?: number): number => result.losses.slice(from, to).reduce((sum, l) => sum + l.to - l.from, 0);
/** Потери атакующих в бою; `n` — сколько их было. */
export const tollOf = (result: BattleResult, n: number): number => toll(result, 0, n);
/** Чего бой стоит атакующему: победа, сбитый форт, чужие потери без своих. Защитнику — то же с минусом. */
export const worthOf = (result: BattleResult, n: number): number => (result.won ? WIN : 0) + (result.silenced ? FELL : 0) + toll(result, n) - toll(result, 0, n);

/** Ъ78: насколько армия продвинулась к цели: проигранный бой меряют только уроном врагу — свои потери в нём не довод, иначе лучшим выйдет тот, кто цел, потому что бесполезен. */
export const progressOf = (result: BattleResult, n: number): number => (result.silenced ? FELL : 0) + toll(result, n) + (result.won ? WIN - toll(result, 0, n) : 0);

const FOOT: readonly Arm[] = ['lineInfantry', 'heavyInfantry', 'lightInfantry'];
const armOf = (r: Regiment): Arm => REGIMENTS[r.kind].arm;
export const isHorse = (r: Regiment): boolean => armOf(r).endsWith('Cavalry');
/** Ъ80: куда конницу не ведут — в поле, где лес, горы или болото (Ч44) либо где половина защитников и больше — линейная пехота (Ч33). Под стену она идёт, только если с ней потерь не больше. */
export const noRide = (ground: Ground, fort: number, defenders: readonly Regiment[]): boolean =>
  !fort && (ground === 'forest' || ground === 'mountains' || ground === 'swamp' || (defenders.length > 0 && 2 * defenders.filter((r) => armOf(r) === 'lineInfantry').length >= defenders.length));
const weave = (...rows: Regiment[][]): Regiment[] => Array.from({ length: Math.max(0, ...rows.map((row) => row.length)) }, (_, i) => rows.flatMap((row) => row.slice(i, i + 1))).flat();

/** Ъ79: способы собрать армию — как стояли, штурм (пехота вперёд), пролом (пушка и пехота через одного, лёгкие пушки раньше), поле (пехота, конница, огонь). Конница на стену идёт последней. */
export function lineups(ready: readonly Regiment[]): Regiment[][] {
  const of = (...arms: Arm[]): Regiment[] => ready.filter((r) => arms.includes(armOf(r)));
  const [foot, bows, guns, horse] = [of(...FOOT), of('archers'), [...of('lightArtillery'), ...of('heavyArtillery')], ready.filter(isHorse)];
  const lines = [[...ready], [...foot, ...bows, ...guns, ...horse], [...weave(guns, [...foot, ...bows]), ...horse], weave(foot, horse, [...guns, ...bows])];
  const key = (line: readonly Regiment[]): string => line.map((r) => r.id).join();
  return lines.filter((line, i) => lines.findIndex((l) => key(l) === key(line)) === i);
}
