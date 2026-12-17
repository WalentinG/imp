// Гражданские дома: строители поднимают клетки, инженеры связывают нужные, старатель ищет руду.
import type { Game, Order, PowerId } from '@imp/rules';
import { distance, type CellId } from '@imp/rules/board';
import { FOODS, LEVEL_WORK, type Good, type UnitKind } from '@imp/rules/content';
import { knownDeposits, levelOf, unitAt, type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { levelCap, recipeOpen } from '@imp/rules/modules/technology';
import { links, type Link } from '@imp/rules/modules/transport';
import { affords, civ, pol, shelf, tec } from '../first/parts.ts';
import { spot } from './common.ts';
import { lay, section } from './roads.ts';

const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);

/** Отряды без работы и без сна, по порядку имён. */
export const idle = (game: Game, power: PowerId, kind: UnitKind): Unit[] => (civ(game).units as Unit[]).filter((u) => u.power === power && u.kind === kind && !civ(game).works.some((w) => w.unit === u.id));

/** Что даёт клетка, насколько это знает держава; null — ничего или не разведано. */
export function goodAt(game: Game, power: PowerId, cell: CellId): Good | null {
  const terrain = game.board.cells[cell]!.terrain;
  if (!terrain || terrain.water || !terrain.resource) return null;
  return terrain.needsSurvey ? (knownDeposits(civ(game), power)[cell] ?? null) : (terrain.resource as Good);
}

/** Клетки `ways`, которые строителю есть куда поднимать: не выше перевозки, местности и науки. Сперва еда, если её впритык, потом самая низкая. */
export function build(game: Game, power: PowerId, builders: readonly Unit[], ways: Iterable<readonly [CellId, Link]>, hungry: boolean, worth: (good: Good) => number): Order[] {
  const orders: Order[] = [];
  const list = [...ways].flatMap(([cell, { land, water }]) => {
    const good = goodAt(game, power, cell);
    const level = levelOf(civ(game), cell);
    const terrain = game.board.cells[cell]!.terrain!;
    if (!good || !worth(good) || level >= Math.min(Math.max(land, water), terrain.maxLevel, levelCap(tec(game), power, good))) return [];
    return civ(game).works.some((w) => w.cell === cell) ? [] : [{ cell, level, rank: (hungry && isFood(good) ? 10 : 0) + worth(good) - 4 * level }];
  }).sort((a, b) => b.rank - a.rank);
  const taken = new Set<CellId>();
  for (const unit of builders) {
    const wish = list.find(({ cell }) => !taken.has(cell) && (cell === unit.cell || !unitAt(civ(game), cell, power)));
    if (!wish) continue;
    taken.add(wish.cell);
    if (wish.cell !== unit.cell) orders.push({ power, order: 'move', unit: unit.id, ...spot(game, wish.cell) });
    else if (affords(game, power, LEVEL_WORK[wish.level + 1]!.cost)) orders.push({ power, order: 'improve', unit: unit.id });
  }
  return orders;
}

/** Какое сырьё стоит работы дома и насколько: без чугуна не построить ничего, без еды некому работать. */
const HOME: Readonly<Partial<Record<Good, number>>> = { iron: 8, grain: 6, meat: 6, timber: 4, tin: 5, copper: 5, coal: 4, wool: 2 };
/** Столько железа и леса за ход хватает; до железа последний чугун уходит только на него. */
const IRON = 3;
const TIMBER = 6;
const THRIFT = 4;

/** Сколько этого сырья за ход приходит со своей земли. */
function income(game: Game, power: PowerId, ways: ReadonlyMap<CellId, Link>, good: Good): number {
  return [...ways].reduce((sum, [cell, { land, water }]) => (goodAt(game, power, cell) === good ? sum + Math.min(levelOf(civ(game), cell), Math.max(land, water)) : sum), 0);
}

export function homeWorks(game: Game, power: PowerId, builders: readonly Unit[], engineers: readonly Unit[], hungry: boolean): Order[] {
  const ways = links(game.board, pol(game), civ(game), tec(game), power);
  const own = new Set(cellsOf(game.board, pol(game), power).filter((c) => !game.board.cells[c]!.terrain!.water));
  const rich = income(game, power, ways, 'iron') >= IRON;
  const wooden = income(game, power, ways, 'timber') >= TIMBER;
  const saving = !rich && shelf(game, power).castIron <= THRIFT;
  const worth = (good: Good): number => (good === 'coal' && !recipeOpen(tec(game), power, 'steel') ? 0 : saving && good !== 'iron' ? 0 : rich && good === 'iron' ? 4 : !wooden && good === 'timber' ? 9 : (HOME[good] ?? 0));
  const orders = build(game, power, builders, ways, hungry, worth);
  const hub = [capitalOf(pol(game), power)];
  // Второй инженер ведёт дорогу не туда, куда первый.
  const claimed = new Set<CellId>();
  const bare = (least: number) => (cell: CellId): boolean => own.has(cell) && !claimed.has(cell) && !ways.get(cell)!.land && worth(goodAt(game, power, cell) ?? 'money') >= least;
  for (const unit of engineers) {
    const next = [9, 8, 5, 4, 2].map((least) => section(game, hub, own, bare(least))).find(Boolean);
    if (!next) break;
    for (const c of [next[1], ...game.board.cells[next[1]]!.neighbors]) claimed.add(c);
    orders.push(...lay(game, power, unit, next));
  }
  return orders;
}

/** Старатель дома: ближайшая к столице неразведанная клетка. */
export function prospect(game: Game, power: PowerId, unit: Unit): Order[] {
  const { board } = game;
  const open = (c: CellId): boolean => !!board.cells[c]!.terrain?.needsSurvey && civ(game).surveys[power]?.[c] === undefined;
  if (open(unit.cell)) return [{ power, order: 'prospect', unit: unit.id }];
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const far = (c: CellId): number => distance(board, board.cells[c]!, capital);
  const goal = cellsOf(board, pol(game), power).filter((c) => open(c) && !unitAt(civ(game), c, power)).sort((a, b) => far(a) - far(b) || a - b)[0];
  return goal === undefined ? [] : [{ power, order: 'move', unit: unit.id, ...spot(game, goal) }];
}

/** Нашёл ли старатель дома столько железа, чтобы можно было плыть. */
export const ironFound = (game: Game, power: PowerId): boolean => cellsOf(game.board, pol(game), power).filter((c) => goodAt(game, power, c) === 'iron').length >= IRON;
