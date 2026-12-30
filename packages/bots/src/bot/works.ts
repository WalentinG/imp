// Гражданские: строитель поднимает клетки, инженер ведёт дороги.
import type { Game, Order, PowerId } from '@imp/rules';
import { FOODS, FORT_WORK, LEVEL_WORK, levelWork, portWork, roadWork, roadWorkIn, type Bundle, type Good } from '@imp/rules/content';
import { fortOf, levelOf, unitAt, yieldOf, type Unit } from '@imp/rules/modules/civilians';
import { capitalOf, cellsOf } from '@imp/rules/modules/politics';
import { levelCap, recipeOpen } from '@imp/rules/modules/technology';
import { homeGrain } from '@imp/rules/modules/transport';
import { fortify } from './forts.ts';
import { affords, civ, inNewWorld, islander, linksOf, pol, shelf, spend, tec } from './parts.ts';
import { foodAfloat } from './haul.ts';
import { young } from './growth.ts';
import { homePort } from './port.ts';
import { goodAt, prospect } from './prospect.ts';

const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);
const idle = (game: Game, id: string): Unit | undefined => (civ(game).works.some((w) => w.unit === id) ? undefined : civ(game).units.find((u) => u.id === id));
const spot = (game: Game, cell: number): { x: number; y: number } => ({ x: game.board.cells[cell]!.x, y: game.board.cells[cell]!.y });

/** Приход еды за ход: поля с учётом перевозки, рыба (К7) и зерно (П13) столицы и то, что привезут трюмы. */
export function foodIncome(game: Game, power: PowerId): number {
  const { board } = game;
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const fish = [capital.id, ...capital.neighbors].filter((id) => board.cells[id]!.river || board.cells[id]!.terrain?.water).length;
  return foodAfloat(game, power) + [...linksOf(game, power)].reduce((sum, [cell, { land }]) => {
    const made = yieldOf(board, civ(game), cell);
    return made && isFood(made.good) ? sum + Math.min(made.amount, land) : sum;
  }, fish + homeGrain(game.state.settings));
}

/** Сколько чугуна держать на железо, пока своего нет: без чугуна не построить ничего, и купить его почти не у кого. */
const IRON = 1;
/** Столько своего железа и леса за ход — раньше всего остального. */
const BASE = 2;
/** Ъ69: малой державе, пока еда впритык, — столько: остальное сырьё она купит, а еду нет. */
const FIRST = 1;
/** Ъ69: своей шерсти за ход — два рабочих за четыре хода; потом она наравне с прочим. */
const SHEEP = 4;
/** Сырья на складе столько, что больше пока не нужно. */
const PLENTY = 12;
const ROAD = roadWork('.', '.').cost;

/** Приход своего сырья за ход по суше. */
const income = (game: Game, power: PowerId, good: Good): number =>
  [...linksOf(game, power)].reduce((sum, [cell, { land }]) => (goodAt(game, power, cell) === good ? sum + Math.min(levelOf(civ(game), cell), land) : sum), 0);

/** Ъ56: такого сырья на складе уже много — чугун дороже. */
const plenty = (game: Game, power: PowerId, good: Good): boolean => !isFood(good) && shelf(game, power)[good] > PLENTY;

/** Что нужнее, от первого к последнему: железо и лес на чугун и доски, уголь, когда открыта плавка (Ъ16), еда, когда она впритык, шерсть на рабочих (Ъ69), остальная руда, остальное. */
function ranks(game: Game, power: PowerId, hungry: boolean): (good: Good) => number {
  const steel: readonly Good[] = recipeOpen(tec(game), power, 'steel') ? ['coal'] : [];
  const need = hungry && young(game, power) ? FIRST : BASE;
  const short = (['iron', 'timber', ...steel] as const).filter((good) => income(game, power, good) < need);
  const sheep: readonly Good[] = income(game, power, 'wool') < SHEEP ? ['wool'] : [];
  const order: readonly Good[] = [...short, ...(hungry ? FOODS : []), ...sheep, 'iron', 'timber', 'copper', 'tin', 'coal', 'wool'];
  return (good) => (plenty(game, power, good) ? order.length : 0) + (order.indexOf(good) < 0 ? order.length : isFood(good) && hungry ? short.length : order.indexOf(good));
}

/** Материалов хватает, и последний чугун не уходит мимо железа. */
export const spares = (game: Game, power: PowerId, good: Good | null, cost: Bundle): boolean =>
  affords(game, power, cost) && (good === 'iron' || income(game, power, 'iron') > 0 || shelf(game, power).castIron - (cost.castIron ?? 0) >= IRON);

/** Строитель поднимает самую нужную клетку, на которую есть материалы, из таких — самую низкую; только то, что перевозка вывезет. Берётся сразу, где бы она ни была (Г15, Ъ56). */
function build(game: Game, power: PowerId, rank: (good: Good) => number, here: Unit, taken: ReadonlySet<number>): Order[] {
  const wish = [...linksOf(game, power)]
    .flatMap(([cell, { land }]) => {
      const good = goodAt(game, power, cell);
      const level = levelOf(civ(game), cell);
      if (!good || taken.has(cell) || plenty(game, power, good) || level >= Math.min(land, game.board.cells[cell]!.terrain!.maxLevel, levelCap(tec(game), power, good))) return [];
      const other = unitAt(civ(game), cell);
      return (other && other.id !== here.id) || !spares(game, power, good, LEVEL_WORK[level + 1]!.cost) ? [] : [{ cell, level, good }];
    })
    .sort((a, b) => rank(a.good) - rank(b.good) || a.level - b.level)[0];
  if (!wish) return [];
  return [{ power, order: 'improve', unit: here.id, ...spot(game, wish.cell) }];
}

/** Дороги состояния как множество: список один на состояние, поэтому множество строится один раз. */
const built = new WeakMap<object, Set<string>>();
const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const laid = (game: Game, a: number, b: number): boolean => {
  const { roads } = civ(game);
  if (!built.has(roads)) built.set(roads, new Set(roads.map(([u, v]) => key(u, v))));
  return built.get(roads)!.has(key(a, b));
};

/** Первый инженер сперва строит форты (Ъ14) — заморские, только пока второго нет, — потом ведёт дорогу к ближайшему по срокам месту, рядом с которым есть непривязанная клетка с самым нужным. */
function pave(game: Game, power: PowerId, rank: (good: Good) => number): Order[] {
  const { board } = game;
  const id = `${power}-engineer-1`;
  const here = idle(game, id);
  if (!here) return [];
  const port = homePort(game, power, here);
  if (port.length) return port;
  // Ъ67: до столицы острова дотянется любой флот, поэтому её форт не ждёт роста.
  const wall = islander(game, power) && young(game, power) ? fortify(game, power, here, 'capital') : [];
  if (wall.length) return wall;
  const forts = young(game, power) ? [] : fortify(game, power, here, civ(game).units.some((u) => u.power === power && u.kind === 'engineer' && u.id !== id) ? 'home' : 'all');
  if (forts.length) return forts;
  const own = new Set(cellsOf(board, pol(game), power).filter((c) => !board.cells[c]!.terrain!.water));
  const link = linksOf(game, power);
  const wanted = (c: number): Good[] => (own.has(c) && link.get(c)!.land === 0 ? [goodAt(game, power, c)].filter((g): g is Good => g !== null && g !== 'horses' && g !== 'wool') : []);
  // Кратчайший по срокам путь от столицы; по готовой дороге бесплатно.
  const capital = capitalOf(pol(game), power);
  const best = new Map<number, { cost: number; from: number | null }>([[capital, { cost: 0, from: null }]]);
  const queue = [capital];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    for (const n of board.cells[c]!.neighbors.filter((x) => own.has(x))) {
      const cost = best.get(c)!.cost + (laid(game, c, n) ? 0 : roadWork(board.cells[c]!.code, board.cells[n]!.code).turns);
      if (cost >= (best.get(n)?.cost ?? Infinity)) continue;
      best.set(n, { cost, from: c });
      queue.push(n);
    }
  }
  // Из нужного — ближайшее.
  const goal = [...best]
    .flatMap(([c, { cost }]) => (cost > 0 ? board.cells[c]!.neighbors.flatMap(wanted).map((good) => ({ c, cost, good })) : []))
    .sort((a, b) => rank(a.good) - rank(b.good) || a.cost - b.cost || a.c - b.c)[0];
  if (!goal) return [];
  const path = [goal.c];
  while (best.get(path[0]!)!.from !== null) path.unshift(best.get(path[0]!)!.from!);
  const step = path.findIndex((to, i) => i > 0 && !laid(game, path[i - 1]!, to));
  if (step < 0) return [];
  const [from, to] = [path[step - 1]!, path[step]!];
  if (here.cell === from) return spares(game, power, goal.good, ROAD) ? [{ power, order: 'road', unit: id, ...spot(game, to) }] : [];
  return unitAt(civ(game), from) ? [] : [{ power, order: 'move', unit: id, ...spot(game, from) }];
}

/** Сколько материалов уйдёт на стройки из `orders`. */
export function worksCost(game: Game, orders: readonly Order[]): Bundle {
  const total: Record<string, number> = {};
  for (const { order, unit, x, y } of orders) {
    const { cells } = game.board;
    const at = civ(game).units.find((u) => u.id === unit)?.cell;
    if (at === undefined) continue;
    const cell = order === 'improve' && x !== undefined ? cells.find((c) => c.x === x && c.y === y)!.id : at;
    const afar = inNewWorld(game, cell);
    const spec = order === 'improve' ? levelWork(levelOf(civ(game), cell) + 1, afar) : order === 'fort' ? FORT_WORK[fortOf(civ(game), cell) + 1] : order === 'port' ? portWork(afar) : order === 'road' ? roadWorkIn(cells[cell]!.code, cells.find((c) => c.x === x && c.y === y)!.code, afar) : undefined;
    for (const [good, n] of Object.entries(spec?.cost ?? {})) total[good] = (total[good] ?? 0) + n!;
  }
  return total;
}

/** Приказы обоим. Материалов на двоих может не хватить, а клетка нужна одному: инженер уступает строителю. */
export function works(game: Game, power: PowerId, hungry: boolean): Order[] {
  const rank = ranks(game, power, hungry);
  // Строителей может быть двое: второму — то, что осталось от первого.
  const builder: Order[] = [];
  const taken = new Set<number>();
  let left = game;
  for (const unit of civ(game).units.filter((u) => u.power === power && u.kind === 'builder' && idle(game, u.id))) {
    const orders = build(left, power, rank, unit, taken);
    builder.push(...orders);
    for (const o of orders) taken.add(game.board.cells.find((c) => c.x === o.x && c.y === o.y)!.id);
    left = spend(left, power, worksCost(game, orders));
  }
  const explorer = idle(game, `${power}-explorer-1`);
  return [...builder, ...(explorer ? prospect(game, power, explorer) : []), ...pave(left, power, rank).filter((o) => !builder.some((b) => o.order === 'move' && b.x === o.x && b.y === o.y))];
}
