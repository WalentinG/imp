// Форты (Ъ14): уровень 1 — в каждой области с городом, уровень 2 — на границе и у берега. Строит инженер.
import type { Game, Order, PowerId } from '@imp/rules';
import type { ProvinceId } from '@imp/rules/board';
import { FORT_WORK, type Bundle } from '@imp/rules/content';
import { type Unit } from '@imp/rules/modules/civilians';
import { fortCap } from '@imp/rules/modules/technology';
import { atWar } from '@imp/rules/modules/diplomacy';
import { fortIn, postedIn } from './force.ts';
import { byWorth } from './garrison.ts';
import { affords, civ, dip, homeOf, neighboursOf, outlands, overland, pol, tec } from './parts.ts';
import { homelands } from './stance.ts';
import { shoreOf } from './threat.ts';

/** На границе с чужими или у моря. */
const exposed = (game: Game, power: PowerId, p: ProvinceId): boolean => shoreOf(game, p) !== null || neighboursOf(game.board, p).some((n) => (pol(game).owners[n] ?? power) !== power);

/** Области, где форт ниже нужного, от первых к последним: сперва везде первый уровень, потом второй; заморские — после всех своих. */
function weak(game: Game, power: PowerId): ProvinceId[] {
  const wants = (p: ProvinceId): number => (game.board.provinces.get(p)!.town === null ? 0 : Math.min(exposed(game, power, p) ? 2 : 1, fortCap(tec(game), power)));
  const near = overland(game, power);
  // Ъ108: взятая область у границы с врагом, где уже стоит свой гарнизон, — раньше прочих: после захвата форта в ней нет (Ч21), а враг рядом.
  const own = homelands(game, power);
  const taken = (p: ProvinceId): boolean => !own.includes(p) && near.has(p) && postedIn(game, p).some((r) => r.owner === power) && neighboursOf(game.board, p).some((n) => atWar(dip(game), power, pol(game).owners[n] ?? power));
  return byWorth(game, power).filter((p) => fortIn(game, p) < wants(p)).sort((a, b) => Number(taken(b)) - Number(taken(a)) || Number(near.has(b)) - Number(near.has(a)) || fortIn(game, a) - fortIn(game, b));
}
const costOf = (game: Game, p: ProvinceId): Bundle => FORT_WORK[fortIn(game, p) + 1]!.cost;

/** Сколько чего держать на следующий форт. */
export function fortGoal(game: Game, power: PowerId): Bundle {
  const next = weak(game, power)[0];
  return next === undefined ? {} : costOf(game, next);
}

/** Какие форты чьи: `capital` — только столица, `home` — свои области, `abroad` — заморские, `first` — заморские, где форта нет вовсе. */
export type Reach = 'all' | 'home' | 'abroad' | 'first' | 'capital';
const within = (game: Game, power: PowerId, where: Reach): ((p: ProvinceId) => boolean) => {
  if (where === 'capital') return (p) => p === homeOf(game, power);
  const out = outlands(game, power);
  return (p) => where === 'all' || (where === 'home' ? !out.includes(p) : out.includes(p) && (where === 'abroad' || fortIn(game, p) === 0));
};

/** Куда инженеру идти или что строить; пусто — форты в порядке, не хватает материалов или науки. */
export function fortify(game: Game, power: PowerId, engineer: Unit, where: Reach = 'all'): Order[] {
  const { board } = game;
  // Двое на один форт не идут: второму правила откажут.
  const begun = (p: ProvinceId): boolean => civ(game).works.some((w) => w.unit !== engineer.id && w.cell === board.provinces.get(p)!.town);
  const p = weak(game, power).filter(within(game, power, where)).find((p) => affords(game, power, costOf(game, p)) && !begun(p));
  if (p === undefined) return [];
  const town = board.provinces.get(p)!.town!;
  return engineer.cell === town ? [{ power, order: 'fort', unit: engineer.id }] : [{ power, order: 'move', unit: engineer.id, x: board.cells[town]!.x, y: board.cells[town]!.y }];
}
