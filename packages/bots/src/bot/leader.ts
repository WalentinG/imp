// Против лидера (Ъ22–Ъ25, Ъ132–Ъ137). Кто за лидера играет, бот не знает и не спрашивает.
import type { Game, PowerId } from '@imp/rules';
import { atWar } from '@imp/rules/modules/diplomacy';
import { newWorld, provincesHeld, provincesToWin } from '@imp/rules/modules/politics';
import { armyOf } from './force.ts';
import { civ, dip, ind, pol, powersOf, tec, workersOf } from './parts.ts';

/** Ъ22: такая доля областей, нужных для победы, делает державу лидером. */
const LEAD = 7 / 10;
/** Ъ89: с такой доли нужных областей растущего уже давят. */
const RISING = 3 / 8;
/** Ъ132: во столько раз сильнее второго — отрыв; раньше этого хода силы ещё не разошлись. */
const APART = 5 / 4;
const SETTLED = 25;

/** Силы держав спрашивают за ход сотни раз, а земля, застройка, люди, полки и науки при этом те же: один расчёт на них. */
function once<T>(count: (game: Game) => T): (game: Game) => T {
  const known = new WeakMap<object, { turn: number; parts: readonly object[]; value: T }>();
  return (game) => {
    const parts = [pol(game), civ(game), tec(game), game.state.modules.army as object, game.state.settings, game.board];
    const old = known.get(ind(game));
    if (old && old.turn === game.state.turn && parts.every((part, i) => part === old.parts[i])) return old.value;
    const value = count(game);
    known.set(ind(game), { turn: game.state.turn, parts, value });
    return value;
  };
}

const heldBy = (game: Game, power: PowerId): number => provincesHeld(game.state.settings, pol(game), power);

/** Годные полки державы в Старом Свете: их видят все (Й5), и счёт у всех один. */
export function bandOf(game: Game, power: PowerId): number {
  const overseas = newWorld(game.state.settings);
  return armyOf(game, power).filter((r) => !overseas.has(r.province)).length;
}

/** Уровни клеток на земле державы в Старом Свете: поля, рудники и леса. */
function worksOf(game: Game, power: PowerId): number {
  const overseas = newWorld(game.state.settings);
  const { owners } = pol(game);
  return Object.entries(civ(game).levels).reduce((sum, [cell, level]) => {
    const { province } = game.board.cells[Number(cell)]!;
    return owners[province] === power && !overseas.has(province) ? sum + level : sum;
  }, 0);
}

type Count = (game: Game, power: PowerId) => number;
/** Сумма долей: каждое число — от среднего по державам. */
const shares = (counts: readonly Count[]) => once((game): ReadonlyMap<PowerId, number> => {
  const all = powersOf(game);
  const lists = counts.map((count) => all.map((p) => count(game, p)));
  return new Map(all.map((p, i) => [p, lists.reduce((sum, list) => sum + (list[i]! * all.length) / (list.reduce((n, x) => n + x, 0) || 1), 0)]));
});
const GROWTH: readonly Count[] = [heldBy, worksOf, workersOf, (g, p) => tec(g)[p]!.known.length];
const grown = shares(GROWTH);
const mighty = shares([...GROWTH, bandOf]);

/** Ъ172: рост державы — области, застройка, рабочие и науки без войска; четыре — обычная держава. */
export const growthOf = (game: Game, power: PowerId): number => grown(game).get(power) ?? 0;

/** Ъ132: сила державы одним числом — рост и годные полки, каждое в долях от среднего по державам; пять — обычная держава. Всё это видно каждому (Ъ5), поэтому и сильнейшего все видят одного. */
export const mightOf = (game: Game, power: PowerId): number => mighty(game).get(power) ?? 0;

/** Первый по числу `of` и второй за ним; у двоих поровну — первого нет. */
function topOf(game: Game, of: (power: PowerId) => number): { power: PowerId; first: number; second: number } | null {
  const [first, second] = powersOf(game).map((power) => ({ power, n: of(power) })).sort((a, b) => b.n - a.n);
  return first && first.n > (second?.n ?? 0) ? { power: first.power, first: first.n, second: second?.n ?? 0 } : null;
}

/** Ъ22: держава, у которой областей больше, чем у каждой другой, и не меньше доли LEAD от нужных для победы; null — лидера нет. */
export const leaderOf = once((game): PowerId | null => {
  const top = topOf(game, (p) => heldBy(game, p));
  return top && top.first >= LEAD * provincesToWin(game.board, game.state.settings) ? top.power : null;
});

/** Ъ89, Ъ132: растущий — лидер (Ъ22), а нет его — сильнейший по `mightOf`, у которого уже не меньше доли RISING нужных областей или отрыв от второго не меньше APART. */
export const risingOf = once((game): PowerId | null => {
  const leader = leaderOf(game);
  if (leader !== null) return leader;
  const settled = game.state.turn >= SETTLED;
  // Ъ172: кто ушёл вперёд хозяйством, опасен и без войска.
  const built = topOf(game, (p) => growthOf(game, p));
  if (settled && built && built.first >= APART * built.second) return built.power;
  const top = topOf(game, (p) => mightOf(game, p));
  if (!top) return null;
  const wide = heldBy(game, top.power) >= RISING * provincesToWin(game.board, game.state.settings);
  return wide || (settled && top.first >= APART * top.second) ? top.power : null;
});

/** Ъ133: во столько раз растущий сильнее второго — отрыв, ради которого остальные бросают свои дела. */
const GAP = 1.15;
export function runaway(game: Game): PowerId | null {
  const rising = risingOf(game);
  return rising !== null && [mightOf, growthOf].some((of) => powersOf(game).every((p) => p === rising || of(game, rising) >= GAP * of(game, p))) ? rising : null;
}

/** Ъ23: лидер, против которого держава объединяется с остальными; null — его нет или это она сама. */
export const menace = (game: Game, power: PowerId): PowerId | null => {
  const leader = leaderOf(game);
  return leader === power ? null : leader;
};

/** Ъ133: полки держав, которые уже воюют с `foe`, кроме самой `power`: столько его полков связано. */
export const pinnedBy = (game: Game, power: PowerId, foe: string): number =>
  powersOf(game).filter((q) => q !== power && q !== foe && atWar(dip(game), q, foe)).reduce((sum, q) => sum + armyOf(game, q).length, 0);

/** Ъ133: растущий, который уже связан другой войной: к ней присоединяются. */
export function beset(game: Game, power: PowerId): PowerId | null {
  const rising = risingOf(game);
  return rising !== null && rising !== power && pinnedBy(game, power, rising) > 0 ? rising : null;
}
