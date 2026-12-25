// Бот-хозяин: учёный бот, который ещё и растёт — кормит, нанимает, строит («Стратегии для ботов», раздел 2).
import { FOODS, LEVEL_WORK, MAX_BIDS, roadWork, type Good } from '../src/content/index.ts';
import type { Game, Order, PowerId } from '../src/index.ts';
import { levelOf, unitAt, yieldOf } from '../src/modules/civilians/api.ts';
import { laborOf } from '../src/modules/industry/api.ts';
import { capitalOf, cellsOf } from '../src/modules/politics/api.ts';
import { levelCap } from '../src/modules/technology/api.ts';
import type { Lots } from '../src/modules/trade/api.ts';
import { holdsOf } from '../src/modules/navy/api.ts';
import { links } from '../src/modules/transport/api.ts';
import { civ, ind, nav, pol, shelf, tec } from './helpers.ts';
import { scholarBot } from './scholar.ts';

/** Что бот не продаёт и докупает, если меньше: материалы на стройку и ткань на одного крестьянина. */
const KEEP = { lumber: 8, castIron: 8, cloth: 2 } as const;
const KEPT = Object.keys(KEEP) as (keyof typeof KEEP)[];
const isFood = (good: Good): boolean => (FOODS as readonly Good[]).includes(good);

/** Приход еды за ход по суше: поля с учётом перевозки и рыба у столицы (К7). */
export function foodIncome(game: Game, power: PowerId): number {
  const { board } = game;
  const link = links(board, pol(game), civ(game), tec(game), power);
  const capital = board.cells[capitalOf(pol(game), power)]!;
  const fish = [capital.id, ...capital.neighbors].filter((id) => board.cells[id]!.river || board.cells[id]!.terrain?.water).length;
  return [...link].reduce((sum, [cell, { land }]) => {
    const made = yieldOf(board, civ(game), cell);
    return made && isFood(made.good) ? sum + Math.min(made.amount, land) : sum;
  }, fish);
}

/** Щ6: корабли едят из того же прихода, что рабочие и полки. */
export const shipsOf = (game: Game, power: PowerId): number => nav(game).ships.filter((s) => s.owner === power).length;

export const workersOf = (game: Game, power: PowerId): number => Object.values(ind(game).workers[power]!).reduce((sum, crew) => sum + crew.total, 0);
export const labor = (game: Game, power: PowerId): number => laborOf(ind(game).workers[power]!);

/** Строитель: еда, если её впритык, иначе самая низкая клетка; только то, что перевозка вывезет. */
function build(game: Game, power: PowerId, hungry: boolean): Order[] {
  const id = `${power}-builder-1`;
  const here = civ(game).units.find((u) => u.id === id);
  if (!here || civ(game).works.some((w) => w.unit === id)) return [];
  const wish = [...links(game.board, pol(game), civ(game), tec(game), power)]
    .flatMap(([cell, { land }]) => {
      const terrain = game.board.cells[cell]!.terrain!;
      const level = levelOf(civ(game), cell);
      if (!terrain.resource || terrain.needsSurvey || terrain.water) return [];
      const good = terrain.resource as Good;
      if (level >= Math.min(land, terrain.maxLevel, levelCap(tec(game), power, good))) return [];
      const other = unitAt(civ(game), cell);
      return other && other.id !== id ? [] : [{ cell, level, food: isFood(good) }];
    })
    .sort((a, b) => Number(hungry && b.food) - Number(hungry && a.food) || a.level - b.level)[0];
  if (!wish) return [];
  if (wish.cell !== here.cell) return [{ power, order: 'move', unit: id, x: game.board.cells[wish.cell]!.x, y: game.board.cells[wish.cell]!.y }];
  const { lumber, castIron } = LEVEL_WORK[wish.level + 1]!.cost;
  return shelf(game, power).lumber >= lumber! && shelf(game, power).castIron >= castIron! ? [{ power, order: 'improve', unit: id }] : [];
}

/** Инженер ведёт дорогу к ближайшему по срокам месту, рядом с которым есть непривязанная клетка с едой или лесом. */
function pave(game: Game, power: PowerId): Order[] {
  const { board } = game;
  const id = `${power}-engineer-1`;
  const here = civ(game).units.find((u) => u.id === id);
  if (!here || civ(game).works.some((w) => w.unit === id)) return [];
  const own = new Set(cellsOf(board, pol(game), power).filter((c) => !board.cells[c]!.terrain!.water));
  const link = links(board, pol(game), civ(game), tec(game), power);
  const wanted = (c: number): boolean => own.has(c) && link.get(c)!.land === 0 && ['grain', 'meat', 'timber'].includes(board.cells[c]!.terrain!.resource ?? '');
  // Кратчайший по срокам путь от столицы; по готовой дороге бесплатно.
  const capital = capitalOf(pol(game), power);
  const best = new Map<number, { cost: number; from: number | null }>([[capital, { cost: 0, from: null }]]);
  const queue = [capital];
  while (queue.length) {
    const c = queue.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost || a - b).shift()!;
    if (board.cells[c]!.neighbors.some(wanted) && best.get(c)!.cost > 0) {
      const path = [c];
      while (best.get(path[0]!)!.from !== null) path.unshift(best.get(path[0]!)!.from!);
      const step = path.findIndex((to, i) => i > 0 && !laid(game, path[i - 1]!, to));
      const [from, to] = [path[step - 1]!, path[step]!].map((n) => board.cells[n]!);
      if (here.cell === from!.id) return shelf(game, power).lumber >= 1 && shelf(game, power).castIron >= 1 ? [{ power, order: 'road', unit: id, x: to!.x, y: to!.y }] : [];
      return unitAt(civ(game), from!.id) ? [] : [{ power, order: 'move', unit: id, x: from!.x, y: from!.y }];
    }
    for (const n of board.cells[c]!.neighbors.filter((x) => own.has(x))) {
      const cost = best.get(c)!.cost + (laid(game, c, n) ? 0 : roadWork(board.cells[c]!.code, board.cells[n]!.code).turns);
      if (cost >= (best.get(n)?.cost ?? Infinity)) continue;
      best.set(n, { cost, from: c });
      queue.push(n);
    }
  }
  return [];
}
/** Дороги состояния как множество: список один на состояние, поэтому множество строится один раз. */
const built = new WeakMap<object, Set<string>>();
const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const laid = (game: Game, a: number, b: number): boolean => {
  const roads = civ(game).roads;
  if (!built.has(roads)) built.set(roads, new Set(roads.map(([u, v]) => key(u, v))));
  return built.get(roads)!.has(key(a, b));
};

/** Порядок советов: еда, люди, стройка; торговля оставляет запас на них. `regiments` — сколько полков ест из того же прихода, корабли бот считает сам. */
export function steward(game: Game, power: PowerId, regiments = 0): Order[] {
  const spare = foodIncome(game, power) - workersOf(game, power) - regiments - shipsOf(game, power);
  const own = shelf(game, power);
  const holds = holdsOf(nav(game), power);
  const builder = build(game, power, spare <= 2);
  // Материалов на двоих может не хватить, а клетка нужна одному: инженер уступает строителю.
  const engineer = pave(game, power).filter((o) => !builder.some((b) => (b.order === 'improve' && o.order === 'road') || (b.order === 'move' && o.order === 'move' && b.x === o.x && b.y === o.y)));
  const orders: Order[] = [...builder, ...engineer];
  if (spare > 0 && own.cloth >= 2) orders.push({ power, order: 'recruit', count: Math.min(spare, Math.floor(own.cloth / 2)) });
  return [
    ...scholarBot(game, power).map((order) => {
      if (order.order !== 'trade') return order;
      const offers = Object.fromEntries(Object.entries(order.offers as Lots).map(([good, n]) => [good, Math.min(n!, own[good as Good] - (KEEP[good as keyof typeof KEEP] ?? 0))]).filter(([, n]) => (n as number) > 0));
      const need = KEPT.filter((good) => own[good] < KEEP[good] && (good !== 'cloth' || spare > 0)).map((good) => [good, Math.min(holds, KEEP[good] - own[good])] as const).filter(([, n]) => n > 0); // без трюмов заявок нет
      const bids = Object.fromEntries([...need, ...Object.entries(order.bids as Lots)].slice(0, MAX_BIDS));
      return { ...order, bids, offers };
    }),
    ...orders,
  ];
}
