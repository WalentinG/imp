// Земля за морем (Ъ44–Ъ47): купец покупает у племён клетки с богатствами, старатель ищет новые; кого для этого нанять. Стройки там — crew.ts.
import { validate, type Game, type Order, type PowerId } from '@imp/rules';
import type { CellId } from '@imp/rules/board';
import { RICHES, UNIT_COST, isRich, landPrice, type Bundle, type Good, type Rich, type UnitKind } from '@imp/rules/content';
import { lotOf, unitAt, type Unit } from '@imp/rules/modules/civilians';
import { missionOf } from '@imp/rules/modules/diplomacy';
import { cellsOf, hostOf, newWorld, tribesOnMap } from '@imp/rules/modules/politics';
import { merchantsOpen } from '@imp/rules/modules/technology';
import { waysIn } from '@imp/rules/modules/transport';
import type { Character } from '../character.ts';
import { hidden, knownTribes, sails } from './overseas.ts';
import { civ, dip, minorsOf, outlands, pol, shelf, tec } from './parts.ts';
import { goodAt, prospect } from './prospect.ts';

/** Покупает ли держава землю за морем: это дело тех, кто дружит с племенами. */
export const settles = (game: Game, character: Character): boolean => character.tribes > 0 && sails(game, character);

/** Есть ли у державы земля за морем: купленная или захваченная. */
export const landed = (game: Game, power: PowerId): boolean => Object.values(civ(game).lots).includes(power) || outlands(game, power).length > 0;

/** Казна, которую покупки не трогают. */
export const PURSE = 200;
/** Столько клеток с железом дома — и старатель плывёт за море. */
const IRON = 3;

export const spot = (game: Game, cell: CellId): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });
export const idle = (game: Game, unit: Unit): boolean => !civ(game).works.some((w) => w.unit === unit.id);
const unitsOf = (game: Game, power: PowerId, kind: UnitKind): Unit[] => civ(game).units.filter((u) => u.power === power && u.kind === kind);
/** Первый строитель и первый инженер работают дома (works.ts), остальные — за морем. */
export const abroad = (game: Game, power: PowerId, kind: UnitKind): Unit[] => unitsOf(game, power, kind).filter((u) => u.id !== `${power}-${kind}-1`);

/** Племена, где держава может покупать и строить: с её посольством и её колонии. */
export const hosts = (game: Game, power: PowerId): string[] => {
  const known = knownTribes(game, power);
  return minorsOf(game).filter((m) => tribesOnMap(game.state.settings).includes(m) && (hostOf(pol(game), m) === power || (known.includes(m) && missionOf(dip(game), power, m) === 'embassy')));
};

/** Клетка с богатством, о которой держава знает; `water` — уровень перевозки до порта. */
export interface Estate<G extends Good = Good> {
  readonly cell: CellId;
  readonly good: G;
  readonly water: number;
}

/** Все такие клетки племён `hosts`. Карта у бота полная, поэтому закрытые клетки он отсеивает сам. */
export function estatesOf(game: Game, power: PowerId): Estate<Rich>[] {
  const closed = hidden(game, power);
  return hosts(game, power).flatMap((tribe) => [...waysIn(game.board, pol(game), civ(game), tec(game), tribe)].flatMap(([cell, { water }]): Estate<Rich>[] => {
    const good = closed.has(cell) ? null : goodAt(game, power, cell);
    return good && isRich(good) ? [{ cell, good, water }] : [];
  }));
}

export interface Purchase {
  readonly orders: Order[];
  /** Что уйдёт со склада в этот ход и что отложено: цена клетки, к которой идёт купец, и деньги на отряд. */
  readonly cost: Bundle;
}

/** Ъ44, Ъ45: нанять недостающего или купить клетку; купец, пришедший на клетку, берёт её, иначе идёт к лучшей из тех, на которые хватает казны. */
export function purchase(game: Game, power: PowerId): Purchase {
  const none: Purchase = { orders: [], cost: {} };
  const purse = shelf(game, power).money - PURSE;
  const kind = missing(game, power);
  // Без строителя и инженера купленная земля почти ничего не даёт: следующая клетка ждёт, пока они не наняты.
  if (kind) {
    const order = { power, order: 'hire', kind };
    // Денег пока мало — копит: иначе казна вся уходит на науку и сырьё.
    return purse >= UNIT_COST.money! && validate(game, order).ok ? { orders: [order], cost: UNIT_COST } : { orders: [], cost: { money: Math.max(0, Math.min(UNIT_COST.money!, purse)) } };
  }
  const merchant = unitsOf(game, power, 'merchant').find((u) => idle(game, u));
  if (!merchant) return none;
  const goal = offers(game, power).filter(({ cell, good }) => landPrice(good)! <= purse && (cell === merchant.cell || !unitAt(civ(game), cell, power)))
    .sort((a, b) => Number(b.cell === merchant.cell) - Number(a.cell === merchant.cell))[0];
  if (!goal) return none;
  const cost = { money: landPrice(goal.good)! };
  return { orders: [goal.cell === merchant.cell ? { power, order: 'buy', unit: merchant.id } : { power, order: 'move', unit: merchant.id, ...spot(game, goal.cell) }], cost };
}

/** Что продаётся: сперва связанное с портом, потом дорогое. */
const offers = (game: Game, power: PowerId): Estate<Rich>[] =>
  estatesOf(game, power).filter(({ cell }) => !lotOf(civ(game), cell)).sort((a, b) => Number(b.water > 0) - Number(a.water > 0) || RICHES[b.good] - RICHES[a.good] || a.cell - b.cell);

/** Столько строителей и столько же инженеров держит за морем самое большее: второй — с четвёртой областью, третий — с восьмой (Ъ46). */
const CREWS = 3;

/** Кого не хватает: купца — как только у племени есть посольство и есть что купить, вторых строителя и инженера — с первой купленной клеткой или захваченной областью (Ъ44, Ъ46). */
export function missing(game: Game, power: PowerId): UnitKind | null {
  const crews = Math.min(CREWS, 1 + Math.floor(outlands(game, power).length / 4));
  if (landed(game, power)) for (const kind of ['builder', 'engineer'] as const) if (abroad(game, power, kind).length < crews) return kind;
  return merchantsOpen(tec(game), power) && !unitsOf(game, power, 'merchant').length && offers(game, power).length ? 'merchant' : null;
}

/** Ъ47: старатель, который нашёл дома железо или всё обошёл, ищет за морем: ближайшая по номеру клетка, где есть что разведать или рядом закрыто; сперва у друзей и у себя. null — остаётся при домашних делах. */
export function explore(game: Game, power: PowerId): Order[] | null {
  const unit = unitsOf(game, power, 'explorer')[0];
  if (!unit || !idle(game, unit)) return null;
  const iron = cellsOf(game.board, pol(game), power).filter((c) => goodAt(game, power, c) === 'iron').length;
  if (iron < IRON && prospect(game, power, unit).length) return null;
  const closed = hidden(game, power);
  const { cells, provinces } = game.board;
  const friends = new Set([power, ...hosts(game, power)]);
  const ore = (c: CellId): boolean => cells[c]!.terrain!.needsSurvey && civ(game).surveys[power]?.[c] === undefined;
  const useful = (c: CellId): boolean => ore(c) || cells[c]!.neighbors.some((n) => closed.has(n));
  const rank = (c: CellId): number => Number(friends.has(pol(game).owners[cells[c]!.province] ?? '')) * 2 + Number(ore(c));
  const goal = [...newWorld(game.state.settings)].flatMap((p) => [...provinces.get(p)!.cells])
    .filter((c) => !closed.has(c) && c !== unit.cell && useful(c))
    .sort((a, b) => rank(b) - rank(a) || a - b)
    .map((c): Order => ({ power, order: 'move', unit: unit.id, ...spot(game, c) }))
    .find((order) => validate(game, order).ok);
  return goal ? [goal] : null;
}
